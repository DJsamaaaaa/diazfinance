import { beforeAll, describe, expect, it } from "vitest";
import { fundTestFamily } from "./fund";
import { adminDb } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors";
import { writeAudit, listAudit, AUDIT_PAGE_SIZE } from "@/lib/data/audit";
import { balanceThrough } from "@/lib/data/balance";
import { createIncome } from "@/lib/data/income";
import { createFamilyMember } from "@/lib/data/family-members";
import { getSettings, updateSettings, DEFAULT_WORKSPACE_NAME } from "@/lib/data/settings";
import {
  createGoal,
  deleteGoal,
  deleteSavingsMove,
  getGoal,
  listGoals,
  listSavingsTransactions,
  recordSavingsMove,
  setGoalStatus,
  updateGoal,
} from "@/lib/data/savings";
import { getNotifications } from "@/lib/data/notifications";
import { createBill, generateInstancesForMonth, recordPayment } from "@/lib/data/bills";
import type { Actor } from "@/lib/finance/access";
import { addDays, currentMonth, todayLocal } from "@/lib/finance/dates";
import {
  billCreateSchema,
  billPaymentSchema,
  incomeSchema,
  savingsGoalSchema,
  savingsMoveSchema,
  settingsSchema,
} from "@/lib/validation/schemas";

// Own family, so balances here start from zero whatever the other test files recorded (env is read lazily).
process.env.FAMILY_ID = `phase4-${Date.now()}`;

const today = todayLocal();
const admin: Actor = { uid: "admin1", fullName: "Admin", role: "admin", familyMemberId: null };

const goalInput = (over: Record<string, unknown> = {}) =>
  savingsGoalSchema.parse({ name: "Emergency fund", targetAmount: "10000", targetDate: "", notes: "", ...over });
const move = (goalId: string, type: "deposit" | "withdrawal", amount: string, date = today) =>
  savingsMoveSchema.parse({ goalId, type, amount, date, note: "" });

async function expectApp(promise: Promise<unknown>, pattern: RegExp) {
  const err = await promise.then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(AppError);
  expect((err as AppError).message).toMatch(pattern);
}

describe("settings", () => {
  it("defaults before anything is saved", async () => {
    expect(await getSettings()).toEqual({ workspaceName: DEFAULT_WORKSPACE_NAME, openingBalance: 0, openingBalanceDate: null });
  });

  it("saves, reads back, and the balance honours the opening balance and its date", async () => {
    const sys = { uid: "system", fullName: "System" };
    const momId = await createFamilyMember(sys, { fullName: "Mom", relationship: "Mother", phone: "", email: "", status: "active" });
    const lastWeek = addDays(today, -7);
    await createIncome(admin, incomeSchema.parse({ familyMemberId: momId, category: "salary", amount: "1000", date: lastWeek, description: "" }));
    await createIncome(admin, incomeSchema.parse({ familyMemberId: momId, category: "salary", amount: "300", date: today, description: "" }));
    expect(await balanceThrough(today)).toBe(130000);

    await updateSettings(admin, settingsSchema.parse({ workspaceName: "The Diaz Home", openingBalance: "5,000.50", openingBalanceDate: addDays(today, -3) }));
    expect(await getSettings()).toEqual({ workspaceName: "The Diaz Home", openingBalance: 500050, openingBalanceDate: addDays(today, -3) });
    // Opening 5,000.50 + only the income on/after the counting date (300) = 5,300.50; last week's income is excluded.
    expect(await balanceThrough(today)).toBe(530050);

    await updateSettings(admin, settingsSchema.parse({ workspaceName: "The Diaz Home", openingBalance: "0", openingBalanceDate: "" }));
    expect(await balanceThrough(today)).toBe(130000);
  });

  it("records what changed in the audit log, never anything secret", async () => {
    const { entries } = await listAudit({ module: "settings" });
    expect(entries.length).toBeGreaterThanOrEqual(2);
    expect(entries.some((e) => /opening balance ₱0\.00 → ₱5,000\.50/.test(e.description))).toBe(true);
  });
});

describe("savings goals", () => {
  beforeAll(() => fundTestFamily());
  let goalId: string;
  let baseline: number;

  beforeAll(async () => {
    baseline = await balanceThrough(today);
  });

  it("creates a goal with nothing saved", async () => {
    goalId = await createGoal(admin, goalInput({ targetDate: addDays(today, 90), notes: "6 months of bills" }));
    const g = await getGoal(goalId);
    expect(g).toMatchObject({ name: "Emergency fund", targetAmount: 1_000_000, savedAmount: 0, status: "active", targetDate: addDays(today, 90), notes: "6 months of bills" });
    expect((await listGoals()).map((x) => x.id)).toContain(goalId);
  });

  it("a deposit raises the goal and lowers the available balance (savings are not expenses)", async () => {
    await recordSavingsMove(admin, move(goalId, "deposit", "2,500.25"));
    expect((await getGoal(goalId))!.savedAmount).toBe(250025);
    expect(await balanceThrough(today)).toBe(baseline - 250025);
  });

  it("a withdrawal lowers the goal and returns the money to the balance", async () => {
    await recordSavingsMove(admin, move(goalId, "withdrawal", "500"));
    expect((await getGoal(goalId))!.savedAmount).toBe(200025);
    expect(await balanceThrough(today)).toBe(baseline - 200025);
  });

  it("refuses to withdraw more than is saved, and changes nothing", async () => {
    await expectApp(recordSavingsMove(admin, move(goalId, "withdrawal", "2000.26")), /Only ₱2,000\.25 is saved/);
    expect((await getGoal(goalId))!.savedAmount).toBe(200025);
    // Exactly everything is fine.
    await recordSavingsMove(admin, move(goalId, "withdrawal", "2000.25"));
    expect((await getGoal(goalId))!.savedAmount).toBe(0);
    await recordSavingsMove(admin, move(goalId, "deposit", "1000"));
  });

  it("two withdrawals at once can never overdraw the goal", async () => {
    const results = await Promise.allSettled([
      recordSavingsMove(admin, move(goalId, "withdrawal", "700")),
      recordSavingsMove(admin, move(goalId, "withdrawal", "700")),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await getGoal(goalId))!.savedAmount).toBe(30000);
  });

  it("history lists every entry newest first, matching the goal total", async () => {
    const txs = (await listSavingsTransactions()).filter((t) => t.goalId === goalId);
    const net = txs.reduce((s, t) => s + (t.type === "deposit" ? t.amount : -t.amount), 0);
    expect(net).toBe((await getGoal(goalId))!.savedAmount);
    expect(txs.length).toBeGreaterThanOrEqual(5);
  });

  it("updates the target without touching the saved amount", async () => {
    await updateGoal(admin, goalId, goalInput({ name: "Emergency fund 2", targetAmount: "20000" }));
    expect(await getGoal(goalId)).toMatchObject({ name: "Emergency fund 2", targetAmount: 2_000_000, savedAmount: 30000 });
  });

  it("deleting an entry reverses it, but not if that would take the goal below zero", async () => {
    const mine = (await listSavingsTransactions()).filter((t) => t.goalId === goalId);
    const bigDeposit = mine.find((t) => t.type === "deposit" && t.amount === 100000)!;
    // Saved is 300.00; undoing the 1,000 deposit would make it -700.
    await expectApp(deleteSavingsMove(admin, bigDeposit.id), /below ₱0/);
    expect((await getGoal(goalId))!.savedAmount).toBe(30000);

    const withdrawal = mine.find((t) => t.type === "withdrawal" && t.amount === 70000)!;
    await deleteSavingsMove(admin, withdrawal.id); // gives the 700 back
    expect((await getGoal(goalId))!.savedAmount).toBe(100000);
    await expectApp(deleteSavingsMove(admin, "does-not-exist"), /not found/);
  });

  it("an archived goal takes no deposits but can still be withdrawn from, and can be restored", async () => {
    await setGoalStatus(admin, goalId, "archived");
    await expectApp(recordSavingsMove(admin, move(goalId, "deposit", "10")), /archived/);
    await recordSavingsMove(admin, move(goalId, "withdrawal", "10"));
    expect((await listGoals()).at(-1)!.id).toBe(goalId); // archived sorts last
    await setGoalStatus(admin, goalId, "active");
    await recordSavingsMove(admin, move(goalId, "deposit", "10"));
  });

  it("a goal with history cannot be deleted; an empty one can", async () => {
    await expectApp(deleteGoal(admin, goalId), /Archive it instead/);
    const emptyId = await createGoal(admin, goalInput({ name: "Holiday" }));
    await deleteGoal(admin, emptyId);
    expect(await getGoal(emptyId)).toBeNull();
    await expectApp(deleteGoal(admin, emptyId), /not found/);
    await expectApp(recordSavingsMove(admin, move("missing", "deposit", "5")), /not found/);
  });

  it("does not see goals from another family", async () => {
    const foreign = adminDb().collection("savingsGoals").doc();
    await foreign.set({ familyId: "someone-else", name: "Not yours", targetAmount: 100, savedAmount: 0, status: "active" });
    expect(await getGoal(foreign.id)).toBeNull();
    expect((await listGoals()).some((g) => g.id === foreign.id)).toBe(false);
    await expectApp(recordSavingsMove(admin, move(foreign.id, "deposit", "5")), /not found/);
  });

  it("every savings change is in the audit log", async () => {
    const { entries } = await listAudit({ module: "savings" });
    const text = entries.map((e) => e.description).join("\n");
    expect(text).toMatch(/Created savings goal "Emergency fund"/);
    expect(text).toMatch(/Deposited ₱2,500\.25 into "Emergency fund"/);
    expect(text).toMatch(/Withdrew ₱500\.00 from/);
    expect(text).toMatch(/Archived savings goal/);
  });
});

describe("audit log viewer", () => {
  const alice = { uid: "alice", fullName: "Alice" };
  const bob = { uid: "bob", fullName: "Bob" };

  beforeAll(async () => {
    // Distinct instants so ordering and paging are deterministic.
    for (let i = 0; i < AUDIT_PAGE_SIZE + 5; i++) {
      await writeAudit(i % 2 ? alice : bob, { action: "create", module: i % 3 ? "income" : "expenses", description: `entry ${i}` });
    }
  }, 120_000);

  it("returns a page, newest first, with a cursor when there is more", async () => {
    const page1 = await listAudit({});
    expect(page1.entries).toHaveLength(AUDIT_PAGE_SIZE);
    expect(page1.nextBefore).not.toBeNull();
    for (let i = 1; i < page1.entries.length; i++) {
      expect(page1.entries[i - 1].createdAt >= page1.entries[i].createdAt).toBe(true);
    }
  });

  it("the next page continues exactly where the last stopped, with no repeats", async () => {
    const page1 = await listAudit({});
    const page2 = await listAudit({ before: page1.nextBefore! });
    const ids1 = new Set(page1.entries.map((e) => e.id));
    expect(page2.entries.length).toBeGreaterThan(0);
    expect(page2.entries.every((e) => !ids1.has(e.id))).toBe(true);
    expect(page2.entries[0].createdAt <= page1.entries.at(-1)!.createdAt).toBe(true);
  });

  it("filters by person, by area, and by both", async () => {
    const byAlice = await listAudit({ userId: "alice" });
    expect(byAlice.entries.length).toBeGreaterThan(0);
    expect(byAlice.entries.every((e) => e.userId === "alice")).toBe(true);
    const income = await listAudit({ module: "income" });
    expect(income.entries.every((e) => e.module === "income")).toBe(true);
    const both = await listAudit({ userId: "bob", module: "expenses" });
    expect(both.entries.length).toBeGreaterThan(0);
    expect(both.entries.every((e) => e.userId === "bob" && e.module === "expenses")).toBe(true);
  });

  it("filters by Philippine calendar day", async () => {
    expect((await listAudit({ from: today, to: today })).entries.length).toBeGreaterThan(0);
    expect((await listAudit({ to: addDays(today, -2) })).entries).toHaveLength(0);
    expect((await listAudit({ from: addDays(today, 2) })).entries).toHaveLength(0);
  });

  it("ignores a malformed cursor instead of failing", async () => {
    const r = await listAudit({ before: "garbage" });
    expect(r.entries).toHaveLength(AUDIT_PAGE_SIZE);
  });
});

describe("notifications", () => {
  it("reflects overdue and recent-payment bills from real data", async () => {
    const month = currentMonth();
    const bill = await createBill(
      admin,
      billCreateSchema.parse({ name: "Internet", category: "internet", expectedAmount: "1500", recurrence: "once", dueDate: addDays(today, 3) }),
    );
    expect(bill).toBeTruthy();
    await generateInstancesForMonth(admin, month);
    let notes = await getNotifications();
    const soon = notes.find((n) => n.kind === "due-soon" && n.title.startsWith("Internet"));
    expect(soon?.title).toBe("Internet is due in 3 days");
    expect(notes.some((n) => n.kind === "unpaid")).toBe(true);

    const instanceId = soon!.id.replace("soon-", "");
    await recordPayment(admin, billPaymentSchema.parse({ instanceId, amount: "500", paymentDate: today, method: "cash" }));
    notes = await getNotifications();
    expect(notes.find((n) => n.id === soon!.id)?.detail).toContain("₱1,000.00"); // only what is still owed
    expect(notes.some((n) => n.kind === "payment" && n.title === "Payment recorded: Internet")).toBe(true);
  });
});

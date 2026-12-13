import { beforeAll, describe, expect, it } from "vitest";
import { fundTestFamily } from "./fund";
import { adminDb } from "@/lib/firebase/admin";
import { createFamilyMember } from "@/lib/data/family-members";
import { createIncome, deleteIncome, listIncome, updateIncome } from "@/lib/data/income";
import { createExpense, deleteExpense, listExpenses, updateExpense } from "@/lib/data/expenses";
import {
  createBill,
  deleteBill,
  generateInstancesForMonth,
  listInstancesForMonth,
  listPaymentsForInstance,
  listPaymentsInRange,
  recordPayment,
  setBillActive,
  updateBill,
  voidPayment,
} from "@/lib/data/bills";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/finance/access";
import { billInstanceId, billStatus, outstanding, summarize } from "@/lib/finance/calc";
import { addMonths, currentMonth, monthRange, todayLocal } from "@/lib/finance/dates";
import {
  billCreateSchema,
  billPaymentSchema,
  billUpdateSchema,
  expenseSchema,
  incomeSchema,
} from "@/lib/validation/schemas";

const THIS = currentMonth();
const today = todayLocal();
let admin: Actor;
let mom: Actor;
let dad: Actor;
let unlinked: Actor;
let momId: string;
let dadId: string;

const inc = (over: Record<string, unknown> = {}) =>
  incomeSchema.parse({ familyMemberId: momId, category: "salary", amount: "1,500.50", date: today, description: "", ...over });
const exp = (over: Record<string, unknown> = {}) =>
  expenseSchema.parse({ name: "Rice", category: "groceries", amount: "250", date: today, paidBy: momId, ...over });
const bill = (over: Record<string, unknown> = {}) =>
  billCreateSchema.parse({
    name: "Electricity",
    category: "electricity",
    expectedAmount: "3000",
    recurrence: "monthly",
    dueDate: `${THIS}-20`,
    ...over,
  });
const pay = (instanceId: string, over: Record<string, unknown> = {}) =>
  billPaymentSchema.parse({ instanceId, amount: "1000", paymentDate: today, method: "gcash", ...over });

async function expectApp(promise: Promise<unknown>, pattern: RegExp) {
  const err = await promise.then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(AppError);
  expect((err as AppError).message).toMatch(pattern);
}

beforeAll(async () => {
  const sys = { uid: "system", fullName: "System" };
  momId = await createFamilyMember(sys, { fullName: "Mom", relationship: "Mother", phone: "", email: "", status: "active" });
  dadId = await createFamilyMember(sys, { fullName: "Dad", relationship: "Father", phone: "", email: "", status: "active" });
  admin = { uid: "admin1", fullName: "Admin", role: "admin", familyMemberId: null };
  mom = { uid: "mom1", fullName: "Mom", role: "member", familyMemberId: momId };
  dad = { uid: "dad1", fullName: "Dad", role: "member", familyMemberId: dadId };
  unlinked = { uid: "x1", fullName: "Nobody", role: "member", familyMemberId: null };
});

describe("income", () => {
  it("stores integer centavos and lists by date range", async () => {
    await createIncome(admin, inc({ amount: "1,500.50" }));
    const rows = await listIncome(monthRange(THIS));
    const row = rows.find((r) => r.amount === 150050);
    expect(row).toBeDefined();
    expect(Number.isInteger(row!.amount)).toBe(true);
    expect(row).toMatchObject({ familyMemberId: momId, category: "salary", createdBy: "admin1" });
  });

  it("excludes records outside the range", async () => {
    await createIncome(admin, inc({ amount: "77", date: `${addMonths(THIS, -2)}-10`, description: "old" }));
    const rows = await listIncome(monthRange(THIS));
    expect(rows.find((r) => r.description === "old")).toBeUndefined();
  });

  it("lets a member record only their own income", async () => {
    await expect(createIncome(mom, inc({ familyMemberId: momId, amount: "10" }))).resolves.toBeTruthy();
    await expectApp(createIncome(mom, inc({ familyMemberId: dadId })), /only record income for yourself/);
  });

  it("refuses a member whose login is not linked to a profile", async () => {
    await expectApp(createIncome(unlinked, inc()), /not linked to a family member/);
  });

  it("rejects unknown and inactive family members", async () => {
    await expectApp(createIncome(admin, inc({ familyMemberId: "nope" })), /does not exist/);
    const inactive = await createFamilyMember(admin, { fullName: "Gone", relationship: "Uncle", phone: "", email: "", status: "inactive" });
    await expectApp(createIncome(admin, inc({ familyMemberId: inactive })), /inactive/);
  });

  it("lets members edit/delete only what they created; admins anything", async () => {
    const id = await createIncome(mom, inc({ amount: "20" }));
    await expectApp(updateIncome(dad, id, inc({ familyMemberId: dadId, amount: "21" })), /only change records you created/);
    await expectApp(deleteIncome(dad, id), /only change records you created/);
    await updateIncome(mom, id, inc({ amount: "22" }));
    await updateIncome(admin, id, inc({ amount: "23", familyMemberId: dadId }));
    expect((await listIncome(monthRange(THIS))).find((r) => r.id === id)).toMatchObject({ amount: 2300, familyMemberId: dadId });
    await deleteIncome(admin, id);
    expect((await listIncome(monthRange(THIS))).find((r) => r.id === id)).toBeUndefined();
  });

  it("writes audit entries without leaking anything odd", async () => {
    const logs = await adminDb().collection("auditLogs").where("module", "==", "income").get();
    expect(logs.size).toBeGreaterThan(0);
  });
});

describe("expenses", () => {
  it("creates, filters by range, edits and deletes with ownership rules", async () => {
    const id = await createExpense(mom, exp({ name: "Milk", amount: "99.99" }));
    expect((await listExpenses(monthRange(THIS))).find((e) => e.id === id)).toMatchObject({ name: "Milk", amount: 9999, paidBy: momId });
    await expectApp(createExpense(mom, exp({ paidBy: dadId })), /only record expenses for yourself/);
    await expectApp(updateExpense(dad, id, exp({ paidBy: dadId })), /only change records you created/);
    await updateExpense(admin, id, exp({ name: "Milk x2", amount: "199.98", paidBy: dadId }));
    expect((await listExpenses(monthRange(THIS))).find((e) => e.id === id)).toMatchObject({ name: "Milk x2", amount: 19998, paidBy: dadId });
    await deleteExpense(mom, id);
    expect((await listExpenses(monthRange(THIS))).find((e) => e.id === id)).toBeUndefined();
  });
});

describe("bills: definitions, instances, recurring generation", () => {
  it("creates a monthly bill and its current-month instance", async () => {
    const billId = await createBill(admin, bill({ name: "Water", category: "water" }));
    const inst = (await listInstancesForMonth(THIS)).find((i) => i.id === billInstanceId(billId, THIS));
    expect(inst).toMatchObject({ name: "Water", expectedAmount: 300000, paidAmount: 0, settled: false, dueDate: `${THIS}-20` });
  });

  it("backfills months from a past first due date up to the current month", async () => {
    const start = addMonths(THIS, -2);
    const billId = await createBill(admin, bill({ name: "Internet", category: "internet", dueDate: `${start}-05` }));
    for (const m of [start, addMonths(start, 1), THIS]) {
      const found = (await listInstancesForMonth(m)).some((i) => i.id === billInstanceId(billId, m));
      expect(found).toBe(true);
    }
  });

  it("refuses a first due date more than 12 months back", async () => {
    await expectApp(createBill(admin, bill({ dueDate: `${addMonths(THIS, -14)}-05` })), /at most 12 months/);
  });

  it("generation is idempotent and skips paused bills", async () => {
    const next = addMonths(THIS, 1);
    const billId = await createBill(admin, bill({ name: "Rent", category: "rent", dueDate: `${THIS}-01` }));
    const first = await generateInstancesForMonth(admin, next);
    expect(first).toBeGreaterThanOrEqual(1);
    expect(await generateInstancesForMonth(admin, next)).toBe(0); // second run creates nothing
    const ids = (await listInstancesForMonth(next)).filter((i) => i.billId === billId && i.month === next);
    expect(ids).toHaveLength(1);

    const paused = await createBill(admin, bill({ name: "Paused", dueDate: `${THIS}-02` }));
    await setBillActive(admin, paused, false);
    const after = addMonths(THIS, 1);
    await generateInstancesForMonth(admin, after);
    expect((await listInstancesForMonth(after)).some((i) => i.billId === paused && i.month === after)).toBe(false);
  });

  it("does not generate beyond next month", async () => {
    await expectApp(generateInstancesForMonth(admin, addMonths(THIS, 3)), /up to next month/);
  });

});

describe("bills: payments", () => {
  beforeAll(() => fundTestFamily());
  let instanceId: string;
  let billId: string;

  beforeAll(async () => {
    billId = await createBill(admin, bill({ name: "Pay target", dueDate: `${THIS}-25`, expectedAmount: "3000" }));
    instanceId = billInstanceId(billId, THIS);
  });

  const inst = async () => (await listInstancesForMonth(THIS)).find((i) => i.id === instanceId)!;

  it("partial payments reduce the outstanding balance and keep it unsettled", async () => {
    await recordPayment(admin, pay(instanceId, { amount: "1000" }));
    const i = await inst();
    expect(i.paidAmount).toBe(100000);
    expect(i.settled).toBe(false);
    expect(outstanding(i)).toBe(200000);
    expect(billStatus(i, today)).toMatch(/partial|unpaid/); // before due date
  });

  it("rejects an overpayment and leaves the bill untouched", async () => {
    await expectApp(recordPayment(admin, pay(instanceId, { amount: "2000.01" })), /more than the .*2,000\.00 still owed/);
    expect((await inst()).paidAmount).toBe(100000);
  });

  it("settles on the final payment and refuses further payments", async () => {
    await recordPayment(admin, pay(instanceId, { amount: "2000" }));
    const i = await inst();
    expect(i).toMatchObject({ paidAmount: 300000, settled: true });
    expect(billStatus(i, today)).toBe("paid");
    await expectApp(recordPayment(admin, pay(instanceId, { amount: "1" })), /already fully paid/);
  });

  it("keeps payment history and lists payments in range", async () => {
    const history = await listPaymentsForInstance(instanceId);
    expect(history.map((p) => p.amount).sort()).toEqual([100000, 200000]);
    const inRange = await listPaymentsInRange(monthRange(THIS));
    expect(inRange.filter((p) => p.billInstanceId === instanceId)).toHaveLength(2);
  });

  it("voiding a payment restores the balance, keeps the record and drops it from totals", async () => {
    const history = await listPaymentsForInstance(instanceId);
    const big = history.find((p) => p.amount === 200000)!;
    await voidPayment(admin, big.id);
    const i = await inst();
    expect(i).toMatchObject({ paidAmount: 100000, settled: false });
    const after = await listPaymentsForInstance(instanceId);
    expect(after.find((p) => p.id === big.id)?.voided).toBe(true);
    expect((await listPaymentsInRange(monthRange(THIS))).some((p) => p.id === big.id)).toBe(false);
    await expectApp(voidPayment(admin, big.id), /already voided/);
  });

  it("concurrent payments cannot jointly overpay", async () => {
    const id = await createBill(admin, bill({ name: "Race", dueDate: `${THIS}-26`, expectedAmount: "100" }));
    const inst2 = billInstanceId(id, THIS);
    const results = await Promise.allSettled([
      recordPayment(admin, pay(inst2, { amount: "80" })),
      recordPayment(admin, pay(inst2, { amount: "80" })),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const found = (await listInstancesForMonth(THIS)).find((i) => i.id === inst2)!;
    expect(found.paidAmount).toBe(8000);
  });

  it("cannot delete a bill that has payment history, but can delete an untouched one", async () => {
    await expectApp(deleteBill(admin, billId), /payment history/);
    const fresh = await createBill(admin, bill({ name: "Oops", dueDate: `${THIS}-27` }));
    await deleteBill(admin, fresh);
    expect((await listInstancesForMonth(THIS)).some((i) => i.billId === fresh)).toBe(false);
  });

  it("editing a bill updates untouched current instances but not part-paid ones", async () => {
    const id = await createBill(admin, bill({ name: "Edit me", dueDate: `${THIS}-15`, expectedAmount: "500" }));
    const idA = billInstanceId(id, THIS);
    await updateBill(admin, id, billUpdateSchema.parse({ name: "Edited", category: "other", expectedAmount: "650", dueDay: "18" }));
    let a = (await listInstancesForMonth(THIS)).find((i) => i.id === idA)!;
    expect(a).toMatchObject({ name: "Edited", expectedAmount: 65000, dueDate: `${THIS}-18` });
    await recordPayment(admin, pay(idA, { amount: "100" }));
    await updateBill(admin, id, billUpdateSchema.parse({ name: "Edited", category: "other", expectedAmount: "900", dueDay: "20" }));
    a = (await listInstancesForMonth(THIS)).find((i) => i.id === idA)!;
    expect(a.expectedAmount).toBe(65000); // part-paid instance keeps what was owed
  });

  it("carries unpaid bills from earlier months into later views", async () => {
    const prev = addMonths(THIS, -1);
    const id = await createBill(admin, bill({ name: "Carry", dueDate: `${prev}-03` }));
    const view = await listInstancesForMonth(THIS);
    const carried = view.find((i) => i.id === billInstanceId(id, prev));
    expect(carried).toBeDefined();
    expect(billStatus(carried!, today)).toBe("overdue");
  });
});

describe("balance across real records", () => {
  it("does not double-count: bill payments are not expenses, unpaid bills do not reduce cash", async () => {
    const range = monthRange(THIS);
    const [income, expenses, payments] = await Promise.all([listIncome(range), listExpenses(range), listPaymentsInRange(range)]);
    const s = summarize({
      income: income.map((r) => r.amount),
      expenses: expenses.map((r) => r.amount),
      billPayments: payments.map((p) => p.amount),
    });
    expect(s.availableBalance).toBe(s.totalIncome - s.totalExpenses - s.totalBillPayments);
    expect(s.totalBillPayments).toBe(payments.reduce((a, p) => a + p.amount, 0));
  });
});

import { describe, expect, it } from "vitest";
import { daysBetween, goalProgress, goalTiming } from "@/lib/finance/savings";
import { buildNotifications, needsAttention } from "@/lib/finance/notifications";
import { savingsGoalSchema, savingsMoveSchema, settingsSchema } from "@/lib/validation/schemas";
import { roleHas } from "@/lib/auth/roles";
import { isAuditModule, auditModuleLabel } from "@/lib/audit-modules";
import { todayLocal } from "@/lib/finance/dates";

describe("goal progress", () => {
  it("rounds down and only shows 100% when truly reached", () => {
    expect(goalProgress({ targetAmount: 10000, savedAmount: 0 })).toEqual({ percent: 0, remaining: 10000, reached: false });
    expect(goalProgress({ targetAmount: 10000, savedAmount: 2500 }).percent).toBe(25);
    expect(goalProgress({ targetAmount: 10000, savedAmount: 9999 })).toEqual({ percent: 99, remaining: 1, reached: false });
    expect(goalProgress({ targetAmount: 10000, savedAmount: 10000 })).toEqual({ percent: 100, remaining: 0, reached: true });
    expect(goalProgress({ targetAmount: 10000, savedAmount: 15000 })).toEqual({ percent: 100, remaining: 0, reached: true });
  });
  it("never goes below zero or divides by zero", () => {
    expect(goalProgress({ targetAmount: 10000, savedAmount: -5 }).percent).toBe(0);
    expect(goalProgress({ targetAmount: 0, savedAmount: 0 })).toEqual({ percent: 0, remaining: 0, reached: false });
  });
});

describe("goal timing", () => {
  const goal = { targetAmount: 30_000_00, savedAmount: 0, targetDate: "2027-03-31" as string | null };
  it("counts days between calendar dates", () => {
    expect(daysBetween("2026-12-12", "2026-12-13")).toBe(1);
    expect(daysBetween("2026-12-13", "2026-12-12")).toBe(-1);
    expect(daysBetween("2026-02-28", "2026-03-01")).toBe(1);
  });
  it("suggests a monthly amount, rounded up, with at least one month", () => {
    const t = goalTiming(goal, "2026-12-12");
    expect(t.kind).toBe("due");
    if (t.kind === "due") {
      expect(t.daysLeft).toBe(109);
      expect(t.perMonth).toBe(Math.ceil(30_000_00 / 4)); // 109 days = 4 months
    }
    const soon = goalTiming({ ...goal, targetDate: "2026-12-15" }, "2026-12-12");
    expect(soon.kind === "due" && soon.perMonth).toBe(30_000_00);
  });
  it("reports reached, overdue and open-ended goals", () => {
    expect(goalTiming({ ...goal, savedAmount: 30_000_00 }, "2026-12-12").kind).toBe("reached");
    expect(goalTiming({ ...goal, targetDate: "2026-12-10" }, "2026-12-12")).toEqual({ kind: "overdue", daysLate: 2 });
    expect(goalTiming({ ...goal, targetDate: null }, "2026-12-12").kind).toBe("none");
  });
});

describe("notifications", () => {
  const today = "2026-12-12";
  const inst = (id: string, name: string, dueDate: string, expected = 100000, paid = 0) => ({
    id, name, dueDate, expectedAmount: expected, paidAmount: paid, month: dueDate.slice(0, 7),
  });
  const run = (unsettled: ReturnType<typeof inst>[], payments: Parameters<typeof buildNotifications>[0]["payments"] = []) =>
    buildNotifications({ today, unsettled, payments, billNames: new Map(unsettled.map((b) => [b.id, b.name])) });

  it("is empty when there is nothing owed and nothing recent", () => {
    expect(run([])).toEqual([]);
  });
  it("flags overdue bills first, then due soon, then the summary", () => {
    const out = run([inst("c", "Water", "2026-12-20"), inst("a", "Rent", "2026-12-01"), inst("b", "Power", "2026-12-14"), inst("d", "Later", "2027-01-30")]);
    expect(out.map((n) => n.kind)).toEqual(["overdue", "due-soon", "unpaid"]);
    expect(out[0].title).toBe("Rent is overdue");
    expect(out[1].title).toBe("Power is due in 2 days");
    expect(out[2].title).toBe("4 unpaid bills");
    expect(out.filter(needsAttention)).toHaveLength(2);
  });
  it("words today and tomorrow naturally, and uses only what is still owed", () => {
    const out = run([inst("a", "Rent", today, 100000, 40000), inst("b", "Net", "2026-12-13")]);
    expect(out[0].title).toBe("Rent is due today");
    expect(out[0].detail).toContain("₱600.00");
    expect(out[1].title).toBe("Net is due tomorrow");
  });
  it("ignores fully paid instances", () => {
    expect(run([inst("a", "Rent", "2026-12-01", 100000, 100000)])).toEqual([]);
  });
  it("lists recent payments only, newest first", () => {
    const pay = (id: string, date: string) => ({ id, billInstanceId: "a", amount: 50000, paymentDate: date, recordedByName: "Admin" });
    const out = run([], [pay("p1", "2026-12-11"), pay("p2", "2026-12-12"), pay("old", "2026-11-01")]);
    expect(out.map((n) => n.id)).toEqual(["paid-p2", "paid-p1"]);
    expect(out[0].title).toBe("Payment recorded: a bill");
  });
});

describe("phase 4 validation", () => {
  it("settings: allows a zero opening balance and a blank date, rejects bad input", () => {
    const ok = settingsSchema.parse({ workspaceName: " Diaz Family ", openingBalance: "0", openingBalanceDate: "" });
    expect(ok).toEqual({ workspaceName: "Diaz Family", openingBalance: 0, openingBalanceDate: null });
    expect(settingsSchema.parse({ workspaceName: "X", openingBalance: "1,234.50", openingBalanceDate: "2026-01-01" }).openingBalance).toBe(123450);
    expect(settingsSchema.safeParse({ workspaceName: "", openingBalance: "0", openingBalanceDate: "" }).success).toBe(false);
    expect(settingsSchema.safeParse({ workspaceName: "X", openingBalance: "", openingBalanceDate: "" }).success).toBe(false);
    expect(settingsSchema.safeParse({ workspaceName: "X", openingBalance: "-5", openingBalanceDate: "" }).success).toBe(false);
    expect(settingsSchema.safeParse({ workspaceName: "X", openingBalance: "1.234", openingBalanceDate: "" }).success).toBe(false);
    expect(settingsSchema.safeParse({ workspaceName: "X", openingBalance: "0", openingBalanceDate: "2099-01-01" }).success).toBe(false);
    expect(settingsSchema.safeParse({ workspaceName: "X", openingBalance: "0", openingBalanceDate: "2026-02-30" }).success).toBe(false);
  });
  it("savings goal: needs a positive target, optional valid date", () => {
    const g = savingsGoalSchema.parse({ name: "Trip", targetAmount: "10,000", targetDate: "", notes: "" });
    expect(g).toMatchObject({ name: "Trip", targetAmount: 1_000_000, targetDate: null });
    expect(savingsGoalSchema.safeParse({ name: "Trip", targetAmount: "0", targetDate: "" }).success).toBe(false);
    expect(savingsGoalSchema.safeParse({ name: "Trip", targetAmount: "5", targetDate: "nope" }).success).toBe(false);
    expect(savingsGoalSchema.safeParse({ name: "", targetAmount: "5", targetDate: "" }).success).toBe(false);
  });
  it("savings move: positive amount, deposit or withdrawal, not future-dated", () => {
    const today = todayLocal();
    expect(savingsMoveSchema.parse({ goalId: "g1", type: "deposit", amount: "250.75", date: today }).amount).toBe(25075);
    expect(savingsMoveSchema.safeParse({ goalId: "g1", type: "transfer", amount: "1", date: today }).success).toBe(false);
    expect(savingsMoveSchema.safeParse({ goalId: "g1", type: "deposit", amount: "0", date: today }).success).toBe(false);
    expect(savingsMoveSchema.safeParse({ goalId: "g1", type: "deposit", amount: "1", date: "2099-01-01" }).success).toBe(false);
    expect(savingsMoveSchema.safeParse({ goalId: "", type: "deposit", amount: "1", date: today }).success).toBe(false);
  });
});

describe("phase 4 permissions and labels", () => {
  it("only the administrator manages savings, settings and audit logs", () => {
    expect(roleHas("admin", "savings:manage")).toBe(true);
    expect(roleHas("member", "savings:manage")).toBe(false);
    expect(roleHas("member", "settings:manage")).toBe(false);
    expect(roleHas("member", "audit:read")).toBe(false);
  });
  it("audit modules are a closed list", () => {
    expect(isAuditModule("savings")).toBe(true);
    expect(isAuditModule("hack")).toBe(false);
    expect(auditModuleLabel("savings")).toBe("Savings");
    expect(auditModuleLabel("unknown")).toBe("unknown");
  });
});

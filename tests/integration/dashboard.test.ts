import { beforeAll, describe, expect, it } from "vitest";

// A family of its own, so totals here are exact and independent of other test files.
process.env.FAMILY_ID = `dash-${Date.now()}`;

import { adminDb } from "@/lib/firebase/admin";
import { createFamilyMember } from "@/lib/data/family-members";
import { createIncome } from "@/lib/data/income";
import { createExpense } from "@/lib/data/expenses";
import { createBill, recordPayment, voidPayment, listPaymentsForInstance } from "@/lib/data/bills";
import { balanceBefore, balanceThrough, getOpeningBalance } from "@/lib/data/balance";
import { getDashboard } from "@/lib/data/dashboard";
import type { Actor } from "@/lib/finance/access";
import { billInstanceId } from "@/lib/finance/calc";
import { billCreateSchema, billPaymentSchema, expenseSchema, incomeSchema } from "@/lib/validation/schemas";

const P = (pesos: number) => pesos * 100;
const TODAY = "2026-12-01";
let admin: Actor;
let momId: string;

beforeAll(async () => {
  const sys = { uid: "system", fullName: "System" };
  momId = await createFamilyMember(sys, { fullName: "Mom", relationship: "Mother", phone: "", email: "", status: "active" });
  admin = { uid: "admin1", fullName: "Admin", role: "admin", familyMemberId: null };
  await adminDb().collection("financialSettings").doc(process.env.FAMILY_ID!).set({
    familyId: process.env.FAMILY_ID, currency: "PHP", openingBalanceCentavos: P(10_000), openingBalanceDate: null,
  });

  const inc = (amount: string, date: string) => createIncome(admin, incomeSchema.parse({ familyMemberId: momId, category: "salary", amount, date }));
  const exp = (name: string, amount: string, date: string) => createExpense(admin, expenseSchema.parse({ name, category: "groceries", amount, date, paidBy: momId }));
  await inc("50000", "2026-01-15");
  await inc("20000", "2026-02-15");
  await exp("Jan food", "5000", "2026-01-20");
  await exp("Feb food", "2500", "2026-02-20");

  await createBill(admin, billCreateSchema.parse({ name: "Rent", category: "rent", expectedAmount: "8000", recurrence: "monthly", dueDate: "2026-03-10" }));
  const billId = (await adminDb().collection("bills").where("familyId", "==", process.env.FAMILY_ID).get()).docs[0].id;
  const pay = (month: string, amount: string, date: string) => recordPayment(admin, billPaymentSchema.parse({ instanceId: billInstanceId(billId, month), amount, paymentDate: date, method: "cash" }));
  await pay("2026-03", "8000", "2026-03-12");
  await pay("2026-04", "3000", "2026-04-12");
  await pay("2026-04", "1000", "2026-04-13");
  const voidMe = (await listPaymentsForInstance(billInstanceId(billId, "2026-04"))).find((p) => p.amount === P(1000))!;
  await voidPayment(admin, voidMe.id);

  const sav = (type: string, amount: number, date: string) =>
    adminDb().collection("savingsTransactions").add({ familyId: process.env.FAMILY_ID, goalId: "g", type, amount, date });
  await sav("deposit", P(4000), "2026-02-20");
  await sav("withdrawal", P(500), "2026-03-01");
});

describe("balance (server-side sums)", () => {
  it("reads the opening balance", async () => {
    expect(await getOpeningBalance()).toEqual({ centavos: P(10_000), date: null });
  });
  it("is the opening balance before any records", async () => {
    expect(await balanceBefore("2026-01-01")).toBe(P(10_000));
  });
  it("applies opening + income - expenses - bill payments - savings, excluding voided payments", async () => {
    expect(await balanceThrough("2026-02-28")).toBe(P(10_000 + 70_000 - 7_500 - 4_000));
    expect(await balanceThrough("2026-12-31")).toBe(P(10_000 + 70_000 - 7_500 - 11_000 - 3_500));
  });
  it("an opening-balance date ignores older records", async () => {
    const open = { centavos: P(10_000), date: "2026-02-01" };
    expect(await balanceThrough("2026-02-28", open)).toBe(P(10_000 + 20_000 - 2_500 - 4_000));
  });
});

describe("dashboard", () => {
  it("year view totals every figure from real records", async () => {
    const d = await getDashboard({ kind: "year", year: 2026 }, TODAY);
    expect(d.cards).toMatchObject({
      income: P(70_000),
      expenses: P(7_500),
      billPayments: P(11_000),
      savings: P(3_500),
      balance: P(10_000 + 70_000 - 7_500 - 11_000 - 3_500),
    });
  });

  it("month view totals only that month and reports the balance at its end", async () => {
    const d = await getDashboard({ kind: "month", month: "2026-02" }, TODAY);
    expect(d.cards).toMatchObject({ income: P(20_000), expenses: P(2_500), billPayments: 0, savings: P(4_000), balance: P(68_500) });
    expect(d.recent.map((r) => r.kind).sort()).toEqual(["expense", "income"]);
    expect(d.categories).toEqual([{ key: "groceries", label: "Groceries", amount: P(2_500) }]);
  });

  it("outstanding bills are as of today, independent of the period; unpaid = partial + untouched", async () => {
    const d = await getDashboard({ kind: "month", month: "2026-01" }, TODAY);
    // April has 5,000 left; May-Dec are 8,000 each (8 months)
    expect(d.cards.unpaid).toBe(P(5_000 + 8 * 8_000));
    expect(d.cards.unpaidCount).toBe(9);
  });

  it("splits overdue from upcoming by today's date", async () => {
    const d = await getDashboard({ kind: "year", year: 2026 }, TODAY);
    expect(d.overdueTotal).toBe(P(5_000 + 7 * 8_000)); // April remainder + May..Nov
    expect(d.overdue[0]).toMatchObject({ name: "Rent", status: "overdue", left: P(5_000) });
    expect(d.upcoming).toHaveLength(1);
    expect(d.upcoming[0]).toMatchObject({ dueDate: "2026-12-10", left: P(8_000) });
  });

  it("builds a running-balance series and marks future months", async () => {
    const d = await getDashboard({ kind: "year", year: 2026 }, TODAY);
    expect(d.series).toHaveLength(12);
    expect(d.series[0]).toMatchObject({ month: "2026-01", balance: P(10_000 + 45_000), future: false });
    expect(d.series[1].balance).toBe(P(68_500));
    expect(d.series[11].future).toBe(false); // December is the current month
    const earlier = await getDashboard({ kind: "year", year: 2026 }, "2026-06-15");
    expect(earlier.series[6].future).toBe(true);
  });

  it("activity feed names who did what, newest first", async () => {
    const d = await getDashboard({ kind: "year", year: 2026 }, TODAY);
    expect(d.activity.length).toBeGreaterThan(0);
    expect(d.activity[0].text).toMatch(/Admin (recorded|paid)/);
    expect(d.activity.some((a) => /₱8,000\.00 towards a bill/.test(a.text))).toBe(true);
  });

  it("a year with no records still returns a valid, zeroed dashboard at the opening balance", async () => {
    const d = await getDashboard({ kind: "year", year: 2030 }, TODAY);
    expect(d.cards).toMatchObject({ income: 0, expenses: 0, billPayments: 0 });
    expect(d.cards.balance).toBe(P(10_000 + 70_000 - 7_500 - 11_000 - 3_500));
  });
});

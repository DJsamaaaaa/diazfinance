// The ONE place financial totals and bill status are computed. Everything is
// integer centavos; nothing here touches floating point money.
//
//   Available balance = opening balance + income received
//                       - expenses paid - bill payments made - savings contributions
//
// Bill payments are NOT expenses (that would count them twice), unpaid bills are
// NOT deducted from cash, and savings are tracked separately from expenses.

import type { Centavos } from "@/lib/money";

export const sum = (amounts: readonly Centavos[]): Centavos => amounts.reduce((a, b) => a + b, 0);

export type PeriodInputs = {
  income: readonly Centavos[];
  expenses: readonly Centavos[];
  billPayments: readonly Centavos[];
  /** Net savings contributions (deposits - withdrawals). Phase 4 supplies real data. */
  savingsNet?: Centavos;
  openingBalance?: Centavos;
};

export type PeriodSummary = {
  totalIncome: Centavos;
  totalExpenses: Centavos;
  totalBillPayments: Centavos;
  savingsNet: Centavos;
  /** Income minus everything that left the family's cash in the period. */
  netCashFlow: Centavos;
  availableBalance: Centavos;
};

export function summarize(i: PeriodInputs): PeriodSummary {
  const totalIncome = sum(i.income);
  const totalExpenses = sum(i.expenses);
  const totalBillPayments = sum(i.billPayments);
  const savingsNet = i.savingsNet ?? 0;
  const netCashFlow = totalIncome - totalExpenses - totalBillPayments - savingsNet;
  return {
    totalIncome,
    totalExpenses,
    totalBillPayments,
    savingsNet,
    netCashFlow,
    availableBalance: (i.openingBalance ?? 0) + netCashFlow,
  };
}

// ---- bills --------------------------------------------------------------

export type BillStatus = "paid" | "partial" | "unpaid" | "overdue";

export type BillAmounts = { expectedAmount: Centavos; paidAmount: Centavos; dueDate: string };

export const outstanding = (b: Pick<BillAmounts, "expectedAmount" | "paidAmount">): Centavos =>
  Math.max(0, b.expectedAmount - b.paidAmount);

/**
 * Status is derived at read time, never stored, so a bill is never "marked paid"
 * by the calendar. Overdue = something is still owed and the due date has passed
 * (a part-paid bill past due is still overdue — the badge shows the part-payment too).
 */
export function billStatus(b: BillAmounts, today: string): BillStatus {
  if (outstanding(b) === 0) return "paid";
  if (b.dueDate < today) return "overdue";
  return b.paidAmount > 0 ? "partial" : "unpaid";
}

/** Deterministic id so generating the same bill+month twice can never duplicate it. */
export function billInstanceId(billId: string, month: string | null): string {
  return `${billId}_${month ?? "once"}`;
}

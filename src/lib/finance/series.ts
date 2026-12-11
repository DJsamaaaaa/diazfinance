// Pure time-series and grouping helpers shared by the dashboard and the reports.
// Inputs are plain records with "YYYY-MM-DD" dates and integer-centavo amounts.

import { addMonths } from "@/lib/finance/dates";
import { sum } from "@/lib/finance/calc";

export type Dated = { date: string; amount: number };

export type MonthPoint = {
  /** "YYYY-MM". */
  month: string;
  income: number;
  expenses: number;
  billPayments: number;
  /** expenses + billPayments: everything that left the family's cash for spending. */
  spending: number;
  /** income - spending (savings are tracked separately). */
  net: number;
  /** Net savings contributed this month (deposits - withdrawals). */
  savingsNet: number;
  /** Cumulative available balance at the end of this month, after savings. */
  balance: number;
};

export const monthsOfYear = (year: number): string[] =>
  Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);

/** Every month from `from` to `to` inclusive (both "YYYY-MM-DD" or "YYYY-MM"). Capped to keep reports bounded. */
export function monthsBetween(from: string, to: string, cap = 120): string[] {
  const out: string[] = [];
  for (let m = from.slice(0, 7); m <= to.slice(0, 7) && out.length < cap; m = addMonths(m, 1)) out.push(m);
  return out;
}

const totalsByMonth = (items: readonly Dated[]) => {
  const map = new Map<string, number>();
  for (const i of items) {
    const m = i.date.slice(0, 7);
    map.set(m, (map.get(m) ?? 0) + i.amount);
  }
  return map;
};

/**
 * One point per month. `startingBalance` is the available balance before the first
 * month (opening balance + everything earlier), so `balance` is a true running balance.
 */
export function monthlySeries(
  months: readonly string[],
  data: { income: readonly Dated[]; expenses: readonly Dated[]; billPayments: readonly Dated[]; savings?: readonly Dated[] },
  startingBalance = 0,
): MonthPoint[] {
  const inc = totalsByMonth(data.income);
  const exp = totalsByMonth(data.expenses);
  const pay = totalsByMonth(data.billPayments);
  const sav = totalsByMonth(data.savings ?? []);
  let balance = startingBalance;
  return months.map((month) => {
    const income = inc.get(month) ?? 0;
    const expenses = exp.get(month) ?? 0;
    const billPayments = pay.get(month) ?? 0;
    const spending = expenses + billPayments;
    const net = income - spending;
    const savingsNet = sav.get(month) ?? 0;
    balance += net - savingsNet;
    return { month, income, expenses, billPayments, spending, net, savingsNet, balance };
  });
}

export type Slice = { key: string; amount: number };

/** Sums amounts by key, largest first. */
export function groupTotals<T>(items: readonly T[], key: (t: T) => string, amount: (t: T) => number): Slice[] {
  const map = new Map<string, number>();
  for (const i of items) map.set(key(i), (map.get(key(i)) ?? 0) + amount(i));
  return [...map.entries()].map(([k, a]) => ({ key: k, amount: a })).sort((a, b) => b.amount - a.amount || a.key.localeCompare(b.key));
}

export const totalOf = (slices: readonly Slice[]) => sum(slices.map((s) => s.amount));

/** Whole-percent share of `part` in `whole` (0 when the whole is 0). Display only. */
export const sharePercent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

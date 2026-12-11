import "server-only";
import { listFamilyMembers } from "@/lib/data/family-members";
import { listIncome } from "@/lib/data/income";
import { listExpenses } from "@/lib/data/expenses";
import { listPaymentsInRange, listUnsettledInstances } from "@/lib/data/bills";
import { listSavingsInRange, savingsNetThrough } from "@/lib/data/savings";
import { balanceBefore, getOpeningBalance } from "@/lib/data/balance";
import { billStatus, outstanding, sum, type BillStatus } from "@/lib/finance/calc";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, labelOf } from "@/lib/finance/categories";
import { currentMonth, localDateOf, monthRange, whenLabel, yearRange } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import { groupTotals, monthlySeries, monthsOfYear, type MonthPoint } from "@/lib/finance/series";

export type DashboardView = { kind: "month"; month: string } | { kind: "year"; year: number };

export type TxRow = { id: string; kind: "income" | "expense" | "bill"; title: string; person: string; date: string; amount: number };
export type BillRow = { id: string; name: string; dueDate: string; left: number; status: BillStatus; person: string };

export type DashboardData = {
  view: DashboardView;
  /** The calendar year the charts cover. */
  year: number;
  period: { from: string; to: string };
  cards: {
    income: number;
    expenses: number;
    billPayments: number;
    /** Still owed on all unpaid and part-paid bills, as of today. */
    unpaid: number;
    unpaidCount: number;
    /** Available balance at the end of the period. */
    balance: number;
    /** Net savings at the end of the period. */
    savings: number;
  };
  series: (MonthPoint & { future: boolean })[];
  selectedMonth: string | null;
  categories: { key: string; label: string; amount: number }[];
  recent: TxRow[];
  upcoming: BillRow[];
  overdue: BillRow[];
  overdueTotal: number;
  activity: { id: string; text: string; when: string }[];
};

/**
 * Everything the dashboard shows, from real records. One year of documents feeds the
 * period totals, the charts and the lists; the opening balance and everything before the
 * year arrive as server-side sums, so cost stays flat as history grows.
 */
export async function getDashboard(view: DashboardView, today: string): Promise<DashboardData> {
  const year = view.kind === "year" ? view.year : Number(view.month.slice(0, 4));
  const yr = yearRange(year);
  const period = view.kind === "month" ? monthRange(view.month) : yr;
  const opening = await getOpeningBalance();

  const [income, expenses, payments, savings, unsettled, members, startBalance, savingsTotal] = await Promise.all([
    listIncome(yr),
    listExpenses(yr),
    listPaymentsInRange(yr),
    listSavingsInRange(yr),
    listUnsettledInstances(),
    listFamilyMembers(),
    balanceBefore(yr.from, opening),
    savingsNetThrough(period.to),
  ]);

  const names = new Map(members.map((m) => [m.id, m.fullName]));
  const who = (id: string | null) => (id ? (names.get(id) ?? "Former member") : "Anyone");
  const inPeriod = (date: string) => date >= period.from && date <= period.to;

  const points = monthlySeries(
    monthsOfYear(year),
    {
      income: income.map((r) => ({ date: r.date, amount: r.amount })),
      expenses: expenses.map((r) => ({ date: r.date, amount: r.amount })),
      billPayments: payments.map((p) => ({ date: p.paymentDate, amount: p.amount })),
      savings,
    },
    startBalance,
  );
  const nowMonth = currentMonth(new Date(`${today}T12:00:00Z`));
  const series = points.map((p) => ({ ...p, future: p.month > nowMonth }));

  const endMonth = period.to.slice(0, 7);
  const balance = points.find((p) => p.month === endMonth)!.balance;

  const pIncome = income.filter((r) => inPeriod(r.date));
  const pExpenses = expenses.filter((r) => inPeriod(r.date));
  const pPayments = payments.filter((p) => inPeriod(p.paymentDate));

  const open = unsettled.filter((b) => outstanding(b) > 0);
  const billRow = (b: (typeof open)[number]): BillRow => ({
    id: b.id, name: b.name, dueDate: b.dueDate, left: outstanding(b), status: billStatus(b, today), person: who(b.assignedMemberId),
  });
  const overdueRows = open.filter((b) => b.dueDate < today).map(billRow);

  const recent: TxRow[] = [
    ...pIncome.map((r): TxRow => ({ id: `i${r.id}`, kind: "income", title: r.description || labelOf(INCOME_CATEGORIES, r.category), person: who(r.familyMemberId), date: r.date, amount: r.amount })),
    ...pExpenses.map((r): TxRow => ({ id: `e${r.id}`, kind: "expense", title: r.name, person: who(r.paidBy), date: r.date, amount: r.amount })),
    ...pPayments.map((p): TxRow => ({ id: `p${p.id}`, kind: "bill", title: `Paid bill`, person: p.recordedByName, date: p.paymentDate, amount: p.amount })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  const activity = [
    ...income.map((r) => ({ id: `i${r.id}`, at: r.createdAt, text: `${r.createdByName} recorded income of ${formatPeso(r.amount)}` })),
    ...expenses.map((r) => ({ id: `e${r.id}`, at: r.createdAt, text: `${r.createdByName} recorded an expense, ${r.name}, of ${formatPeso(r.amount)}` })),
    ...payments.map((p) => ({ id: `p${p.id}`, at: p.createdAt, text: `${p.recordedByName} paid ${formatPeso(p.amount)} towards a bill` })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8)
    .map((a) => ({ id: a.id, text: a.text, when: whenLabel(localDateOf(a.at), today) }));

  return {
    view,
    year,
    period,
    cards: {
      income: sum(pIncome.map((r) => r.amount)),
      expenses: sum(pExpenses.map((r) => r.amount)),
      billPayments: sum(pPayments.map((p) => p.amount)),
      unpaid: sum(open.map(outstanding)),
      unpaidCount: open.length,
      balance,
      savings: savingsTotal,
    },
    series,
    selectedMonth: view.kind === "month" ? view.month : null,
    categories: groupTotals(pExpenses, (r) => r.category, (r) => r.amount).map((s) => ({ ...s, label: labelOf(EXPENSE_CATEGORIES, s.key) })),
    recent,
    upcoming: open.filter((b) => b.dueDate >= today).slice(0, 5).map(billRow),
    overdue: overdueRows.slice(0, 5),
    overdueTotal: sum(overdueRows.map((b) => b.left)),
    activity,
  };
}


// Report builders: pure functions from already-loaded records to a table + summary.
// The same output renders on screen and exports to CSV, so the two can never disagree.

import { billStatus, outstanding, sum } from "@/lib/finance/calc";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, labelOf } from "@/lib/finance/categories";
import type { Cell } from "@/lib/finance/csv";
import { formatMonth } from "@/lib/finance/dates";
import { monthlySeries, monthsBetween, monthsOfYear, groupTotals, sharePercent, type MonthPoint, type Slice } from "@/lib/finance/series";
import type { BillInstanceRecord, BillPaymentRecord, ExpenseRecord, IncomeRecord } from "@/types/models";

export const REPORTS = [
  { id: "income-vs-expenses", label: "Income vs. expenses", blurb: "Month by month: what came in, what went out, what was left." },
  { id: "transactions", label: "All transactions", blurb: "Every income, expense and bill payment in date order." },
  { id: "income", label: "Income report", blurb: "Money received, by category and person." },
  { id: "expenses", label: "Expense report", blurb: "Household spending, by category and person." },
  { id: "bills-paid", label: "Bills payment report", blurb: "Payments made towards bills." },
  { id: "bills-unpaid", label: "Unpaid bills report", blurb: "Everything still owed right now." },
  { id: "contributions", label: "Member contributions", blurb: "Who brought in what, and who paid for what." },
  { id: "annual", label: "Annual summary", blurb: "A full year, month by month." },
] as const;

export type ReportId = (typeof REPORTS)[number]["id"];
export const isReportId = (v: string | undefined): v is ReportId => REPORTS.some((r) => r.id === v);

export type ReportData = {
  range: { from: string; to: string };
  income: readonly IncomeRecord[];
  expenses: readonly ExpenseRecord[];
  payments: readonly BillPaymentRecord[];
  /** Currently unsettled bill instances (for the unpaid report). */
  unsettled: readonly BillInstanceRecord[];
  memberNames: ReadonlyMap<string, string>;
  /** billInstanceId -> bill name, for labelling payments. */
  billNames: ReadonlyMap<string, string>;
  today: string;
  /** Limit the report to one family member (bill payments are not attributable, so they drop out). */
  memberId?: string | null;
  /** Available balance before range.from; lets the annual report show a running balance. */
  startingBalance?: number;
};

export type SummaryItem = { label: string; centavos?: number; text?: string; tone?: "positive" | "negative" | "neutral" };

export type Report = {
  id: ReportId;
  title: string;
  subtitle: string;
  summary: SummaryItem[];
  columns: { label: string; align?: "right" }[];
  rows: Cell[][];
  /** Optional last row (totals), rendered bold and exported too. */
  totalRow?: Cell[];
  /** Plain data only: reports are built on the server and handed to client chart components. */
  chart?: { kind: "months"; points: MonthPoint[] } | { kind: "categories"; title: string; slices: (Slice & { label: string })[] };
  notes: string[];
};

const money = (centavos: number): Cell => ({ centavos });
const day = (date: string): Cell => ({ date });
const name = (m: ReadonlyMap<string, string>, id: string | null | undefined) => (id ? (m.get(id) ?? "Former member") : "—");

function scope(d: ReportData) {
  const inRange = (date: string) => date >= d.range.from && date <= d.range.to;
  const income = d.income.filter((r) => inRange(r.date) && (!d.memberId || r.familyMemberId === d.memberId));
  const expenses = d.expenses.filter((r) => inRange(r.date) && (!d.memberId || r.paidBy === d.memberId));
  const payments = d.memberId ? [] : d.payments.filter((p) => inRange(p.paymentDate) && !p.voided);
  const notes = d.memberId
    ? ["Bill payments belong to the household, not one person, so they are left out while a member is selected."]
    : [];
  return { income, expenses, payments, notes };
}

const periodLabel = (d: ReportData) => `${d.range.from} to ${d.range.to}`;
const sumAmount = (xs: readonly { amount: number }[]) => sum(xs.map((x) => x.amount));
const labelled = (slices: Slice[], opts: typeof INCOME_CATEGORIES | typeof EXPENSE_CATEGORIES) =>
  slices.map((s) => ({ ...s, label: labelOf(opts, s.key) }));

function monthRows(points: MonthPoint[], withBalance: boolean): { rows: Cell[][]; total: Cell[] } {
  const rows = points.map((p) => [
    formatMonth(p.month),
    money(p.income),
    money(p.expenses),
    money(p.billPayments),
    money(p.net),
    ...(withBalance ? [money(p.balance)] : []),
  ]);
  const total = [
    "Total",
    money(sum(points.map((p) => p.income))),
    money(sum(points.map((p) => p.expenses))),
    money(sum(points.map((p) => p.billPayments))),
    money(sum(points.map((p) => p.net))),
    ...(withBalance ? [points.length ? money(points[points.length - 1].balance) : money(0)] : []),
  ];
  return { rows, total };
}

export function buildReport(id: ReportId, d: ReportData): Report {
  const { income, expenses, payments, notes } = scope(d);
  const period = periodLabel(d);

  switch (id) {
    case "income": {
      const total = sumAmount(income);
      const cats = groupTotals(income, (r) => r.category, (r) => r.amount);
      return {
        id, title: "Income report", subtitle: period, notes,
        summary: [
          { label: "Total income", centavos: total, tone: "positive" },
          { label: "Entries", text: String(income.length) },
          { label: "Top category", text: cats[0] ? labelOf(INCOME_CATEGORIES, cats[0].key) : "—" },
        ],
        columns: [{ label: "Date" }, { label: "Received by" }, { label: "Category" }, { label: "Description" }, { label: "Amount", align: "right" }],
        rows: income.map((r) => [day(r.date), name(d.memberNames, r.familyMemberId), labelOf(INCOME_CATEGORIES, r.category), r.description, money(r.amount)]),
        totalRow: ["Total", "", "", "", money(total)],
        chart: { kind: "categories", title: "Income by category", slices: labelled(cats, INCOME_CATEGORIES) },
      };
    }
    case "expenses": {
      const total = sumAmount(expenses);
      const cats = groupTotals(expenses, (r) => r.category, (r) => r.amount);
      return {
        id, title: "Expense report", subtitle: period, notes,
        summary: [
          { label: "Total expenses", centavos: total },
          { label: "Entries", text: String(expenses.length) },
          { label: "Biggest category", text: cats[0] ? labelOf(EXPENSE_CATEGORIES, cats[0].key) : "—" },
        ],
        columns: [{ label: "Date" }, { label: "Expense" }, { label: "Category" }, { label: "Paid by" }, { label: "Notes" }, { label: "Amount", align: "right" }],
        rows: expenses.map((r) => [day(r.date), r.name, labelOf(EXPENSE_CATEGORIES, r.category), name(d.memberNames, r.paidBy), r.description, money(r.amount)]),
        totalRow: ["Total", "", "", "", "", money(total)],
        chart: { kind: "categories", title: "Expenses by category", slices: labelled(cats, EXPENSE_CATEGORIES) },
      };
    }
    case "bills-paid": {
      const total = sumAmount(payments.map((p) => ({ amount: p.amount })));
      return {
        id, title: "Bills payment report", subtitle: period, notes,
        summary: [
          { label: "Total paid", centavos: total },
          { label: "Payments", text: String(payments.length) },
        ],
        columns: [{ label: "Date" }, { label: "Bill" }, { label: "Method" }, { label: "Reference" }, { label: "Recorded by" }, { label: "Amount", align: "right" }],
        rows: payments.map((p) => [day(p.paymentDate), d.billNames.get(p.billInstanceId) ?? "Removed bill", labelOf(PAYMENT_METHODS, p.method), p.referenceNumber, p.recordedByName, money(p.amount)]),
        totalRow: ["Total", "", "", "", "", money(total)],
      };
    }
    case "bills-unpaid": {
      const open = d.unsettled
        .filter((b) => outstanding(b) > 0)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
      const owed = sum(open.map(outstanding));
      const overdue = open.filter((b) => billStatus(b, d.today) === "overdue");
      return {
        id, title: "Unpaid bills report", subtitle: `As of ${d.today}`, notes: ["Shows everything still owed today, whatever the date filter."],
        summary: [
          { label: "Still owed", centavos: owed },
          { label: "Overdue", centavos: sum(overdue.map(outstanding)), tone: overdue.length ? "negative" : "neutral" },
          { label: "Bills", text: String(open.length) },
        ],
        columns: [{ label: "Bill" }, { label: "Responsible" }, { label: "Due" }, { label: "Status" }, { label: "Bill amount", align: "right" }, { label: "Paid", align: "right" }, { label: "Left", align: "right" }],
        rows: open.map((b) => [
          b.name,
          name(d.memberNames, b.assignedMemberId).replace("—", "Anyone"),
          day(b.dueDate),
          { overdue: "Overdue", partial: "Partly paid", unpaid: "Unpaid", paid: "Paid" }[billStatus(b, d.today)],
          money(b.expectedAmount), money(b.paidAmount), money(outstanding(b)),
        ]),
        totalRow: ["Total", "", "", "", money(sum(open.map((b) => b.expectedAmount))), money(sum(open.map((b) => b.paidAmount))), money(owed)],
      };
    }
    case "contributions": {
      const totalIncome = sumAmount(income);
      const ids = new Set([...income.map((r) => r.familyMemberId), ...expenses.map((r) => r.paidBy)]);
      const rows = [...ids]
        .map((mid) => {
          const earned = sumAmount(income.filter((r) => r.familyMemberId === mid));
          const paid = sumAmount(expenses.filter((r) => r.paidBy === mid));
          return { mid, earned, paid, entries: income.filter((r) => r.familyMemberId === mid).length };
        })
        .sort((a, b) => b.earned - a.earned || name(d.memberNames, a.mid).localeCompare(name(d.memberNames, b.mid)));
      return {
        id, title: "Member contribution report", subtitle: period, notes,
        summary: [
          { label: "Total income", centavos: totalIncome, tone: "positive" },
          { label: "Top contributor", text: rows[0] && rows[0].earned > 0 ? name(d.memberNames, rows[0].mid) : "—" },
        ],
        columns: [{ label: "Member" }, { label: "Income", align: "right" }, { label: "Share of income", align: "right" }, { label: "Income entries", align: "right" }, { label: "Expenses paid", align: "right" }],
        rows: rows.map((r) => [name(d.memberNames, r.mid), money(r.earned), `${sharePercent(r.earned, totalIncome)}%`, r.entries, money(r.paid)]),
        totalRow: ["Total", money(totalIncome), totalIncome ? "100%" : "0%", income.length, money(sumAmount(expenses))],
      };
    }
    case "income-vs-expenses":
    case "annual": {
      const months = id === "annual" ? monthsOfYear(Number(d.range.from.slice(0, 4))) : monthsBetween(d.range.from, d.range.to);
      const points = monthlySeries(
        months,
        { income: income.map((r) => ({ date: r.date, amount: r.amount })), expenses: expenses.map((r) => ({ date: r.date, amount: r.amount })), billPayments: payments.map((p) => ({ date: p.paymentDate, amount: p.amount })) },
        d.startingBalance ?? 0,
      );
      const withBalance = id === "annual" && d.startingBalance !== undefined && !d.memberId;
      const { rows, total } = monthRows(points, withBalance);
      const totalIncome = sum(points.map((p) => p.income));
      const net = sum(points.map((p) => p.net));
      const year = d.range.from.slice(0, 4);
      return {
        id, title: id === "annual" ? `Annual financial summary ${year}` : "Income vs. expenses", subtitle: id === "annual" ? `January to December ${year}` : period, notes,
        summary: [
          { label: "Income", centavos: totalIncome, tone: "positive" },
          { label: "Expenses", centavos: sum(points.map((p) => p.expenses)) },
          { label: "Bills paid", centavos: sum(points.map((p) => p.billPayments)) },
          { label: "Net", centavos: net, tone: net < 0 ? "negative" : "positive" },
        ],
        columns: [{ label: "Month" }, { label: "Income", align: "right" }, { label: "Expenses", align: "right" }, { label: "Bills paid", align: "right" }, { label: "Net", align: "right" }, ...(withBalance ? [{ label: "Balance at month end", align: "right" as const }] : [])],
        rows, totalRow: total,
        chart: { kind: "months", points },
      };
    }
    case "transactions": {
      const all = [
        ...income.map((r) => ({ date: r.date, type: "Income", what: r.description || labelOf(INCOME_CATEGORIES, r.category), cat: labelOf(INCOME_CATEGORIES, r.category), who: name(d.memberNames, r.familyMemberId), in: r.amount, out: 0, at: r.createdAt })),
        ...expenses.map((r) => ({ date: r.date, type: "Expense", what: r.name, cat: labelOf(EXPENSE_CATEGORIES, r.category), who: name(d.memberNames, r.paidBy), in: 0, out: r.amount, at: r.createdAt })),
        ...payments.map((p) => ({ date: p.paymentDate, type: "Bill payment", what: d.billNames.get(p.billInstanceId) ?? "Removed bill", cat: labelOf(PAYMENT_METHODS, p.method), who: p.recordedByName, in: 0, out: p.amount, at: p.createdAt })),
      ].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
      const inTotal = sum(all.map((t) => t.in));
      const outTotal = sum(all.map((t) => t.out));
      return {
        id, title: "All transactions", subtitle: period, notes,
        summary: [
          { label: "Money in", centavos: inTotal, tone: "positive" },
          { label: "Money out", centavos: outTotal },
          { label: "Net", centavos: inTotal - outTotal, tone: inTotal - outTotal < 0 ? "negative" : "positive" },
          { label: "Transactions", text: String(all.length) },
        ],
        columns: [{ label: "Date" }, { label: "Type" }, { label: "Description" }, { label: "Category / method" }, { label: "Person" }, { label: "Money in", align: "right" }, { label: "Money out", align: "right" }],
        rows: all.map((t) => [day(t.date), t.type, t.what, t.cat, t.who, t.in ? money(t.in) : null, t.out ? money(t.out) : null]),
        totalRow: ["Total", "", "", "", "", money(inTotal), money(outTotal)],
      };
    }
  }
}

/** Header + rows ready for toCsv (totals row included). */
export function reportCsvRows(r: Report): { headers: string[]; rows: Cell[][] } {
  return { headers: r.columns.map((c) => c.label), rows: r.totalRow ? [...r.rows, r.totalRow] : r.rows };
}

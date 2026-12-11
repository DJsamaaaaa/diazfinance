import "server-only";
import { listFamilyMembers } from "@/lib/data/family-members";
import { listIncome } from "@/lib/data/income";
import { listExpenses } from "@/lib/data/expenses";
import { listInstancesByIds, listPaymentsInRange, listUnsettledInstances } from "@/lib/data/bills";
import { balanceBefore } from "@/lib/data/balance";
import type { ReportParams } from "@/lib/finance/report-params";
import { buildReport, type Report, type ReportData, type ReportId } from "@/lib/finance/reports";

const NEEDS: Record<ReportId, { income: boolean; expenses: boolean; payments: boolean; unsettled: boolean }> = {
  "income-vs-expenses": { income: true, expenses: true, payments: true, unsettled: false },
  annual: { income: true, expenses: true, payments: true, unsettled: false },
  transactions: { income: true, expenses: true, payments: true, unsettled: false },
  income: { income: true, expenses: false, payments: false, unsettled: false },
  expenses: { income: false, expenses: true, payments: false, unsettled: false },
  "bills-paid": { income: false, expenses: false, payments: true, unsettled: false },
  "bills-unpaid": { income: false, expenses: false, payments: false, unsettled: true },
  contributions: { income: true, expenses: true, payments: false, unsettled: false },
};

/** Loads only what the chosen report needs, then builds it. */
export async function runReport(p: ReportParams, today: string): Promise<Report> {
  const range = { from: p.from, to: p.to };
  const need = NEEDS[p.report];
  const [members, income, expenses, payments, unsettled, startingBalance] = await Promise.all([
    listFamilyMembers(),
    need.income ? listIncome(range) : [],
    need.expenses ? listExpenses(range) : [],
    need.payments ? listPaymentsInRange(range) : [],
    need.unsettled ? listUnsettledInstances() : [],
    p.report === "annual" && !p.memberId ? balanceBefore(p.from) : undefined,
  ]);
  const instances = payments.length ? await listInstancesByIds(payments.map((x) => x.billInstanceId)) : [];

  const data: ReportData = {
    range,
    income,
    expenses,
    payments,
    unsettled,
    memberNames: new Map(members.map((m) => [m.id, m.fullName])),
    billNames: new Map(instances.map((i) => [i.id, i.name])),
    today,
    memberId: p.memberId,
    startingBalance,
  };
  return buildReport(p.report, data);
}

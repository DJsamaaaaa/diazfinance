import "server-only";
import { AggregateField, type Query } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { summarize } from "@/lib/finance/calc";
import { prevDay } from "@/lib/finance/dates";
import { savingsNetThrough } from "@/lib/data/savings";

export type Opening = { centavos: number; date: string | null };

export async function getOpeningBalance(): Promise<Opening> {
  const snap = await adminDb().collection("financialSettings").doc(env.familyId).get();
  const d = snap.data();
  return { centavos: Number(d?.openingBalanceCentavos ?? 0), date: (d?.openingBalanceDate as string | null) ?? null };
}

async function total(q: Query, field: string): Promise<number> {
  const snap = await q.aggregate({ total: AggregateField.sum(field) }).get();
  return snap.data().total ?? 0;
}

/**
 * Available balance at the END of `date`, for everything dated on or before it:
 * opening + income - expenses - bill payments - savings (see lib/finance/calc.ts).
 * Uses server-side sum aggregation, so it costs a handful of reads however many
 * transactions exist. An opening-balance date, if set, excludes older records.
 */
export async function balanceThrough(date: string, opening?: Opening): Promise<number> {
  const open = opening ?? (await getOpeningBalance());
  const db = adminDb();
  const bounded = (name: string, dateField: string, extra?: (q: Query) => Query) => {
    let q: Query = db.collection(name).where("familyId", "==", env.familyId).where(dateField, "<=", date);
    if (open.date) q = q.where(dateField, ">=", open.date);
    return extra ? extra(q) : q;
  };
  const [income, expenses, payments, savingsNet] = await Promise.all([
    total(bounded("incomeTransactions", "date"), "amount"),
    total(bounded("expenses", "date"), "amount"),
    total(bounded("billPayments", "paymentDate", (q) => q.where("voided", "==", false)), "amount"),
    savingsNetThrough(date, open.date),
  ]);
  return summarize({
    openingBalance: open.centavos,
    income: [income],
    expenses: [expenses],
    billPayments: [payments],
    savingsNet,
  }).availableBalance;
}

/** Balance just before `date` starts (the previous day's closing balance). */
export const balanceBefore = (date: string, opening?: Opening) => balanceThrough(prevDay(date), opening);

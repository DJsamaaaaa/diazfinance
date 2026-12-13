import "server-only";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { balanceThrough, getOpeningBalance } from "@/lib/data/balance";
import { todayLocal } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";

// Nobody may spend money the household does not have. Expenses, bill payments and savings
// deposits all call this before writing.

/** Refuses `amount` (centavos) if it is more than the available balance. */
export async function checkFunds(amount: number, date: string): Promise<void> {
  if (amount <= 0) return;
  const opening = await getOpeningBalance();
  // Records dated before the opening balance are not part of the balance, so they spend nothing.
  if (opening.date && date < opening.date) return;
  const available = await balanceThrough(todayLocal(), opening);
  if (amount > available) {
    throw new AppError(`Not enough balance. Only ${formatPeso(Math.max(0, available))} is available.`);
  }
}

/**
 * The same check inside a transaction. Every spender reads and writes one lock document, so two
 * people spending at the same moment are handled one after the other and cannot both use the
 * same money. Call it after the transaction's other reads and before its writes.
 */
export async function reserveFunds(t: Transaction, amount: number, date: string): Promise<void> {
  if (amount <= 0) return;
  const lock = adminDb().collection("balanceLocks").doc(env.familyId);
  await t.get(lock);
  await checkFunds(amount, date);
  t.set(lock, { updatedAt: FieldValue.serverTimestamp() });
}

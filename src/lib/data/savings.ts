import "server-only";
import { AggregateField } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";

// Phase 3 only READS savings so the dashboard balance and "Total savings" are right
// the moment Phase 4 starts writing deposits and withdrawals here:
//   savingsTransactions { familyId, goalId, type: "deposit" | "withdrawal", amount (centavos), date }
const col = () => adminDb().collection("savingsTransactions");

export type SavingsMove = { date: string; amount: number };

/** Savings moves in a date range as signed amounts (deposit +, withdrawal -). Positive = money set aside. */
export async function listSavingsInRange(range: { from: string; to: string }): Promise<SavingsMove[]> {
  const snap = await col()
    .where("familyId", "==", env.familyId)
    .where("date", ">=", range.from)
    .where("date", "<=", range.to)
    .get();
  return snap.docs.map((d) => {
    const x = d.data();
    return { date: x.date as string, amount: x.type === "withdrawal" ? -x.amount : x.amount };
  });
}

/** Net savings (deposits - withdrawals) on or before `date`, using server-side sums (cheap reads). */
export async function savingsNetThrough(date: string, from?: string | null): Promise<number> {
  const sum = async (type: "deposit" | "withdrawal") => {
    let q = col().where("familyId", "==", env.familyId).where("type", "==", type).where("date", "<=", date);
    if (from) q = q.where("date", ">=", from);
    const snap = await q.aggregate({ total: AggregateField.sum("amount") }).get();
    return snap.data().total ?? 0;
  };
  const [deposits, withdrawals] = await Promise.all([sum("deposit"), sum("withdrawal")]);
  return deposits - withdrawals;
}

import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { iso } from "@/lib/firebase/serialize";
import { writeAudit } from "@/lib/data/audit";
import { getOpeningBalance } from "@/lib/data/balance";
import { reserveFunds } from "@/lib/data/funds";
import { getFamilyMember } from "@/lib/data/family-members";
import { assertCanModify, memberForWrite, type Actor } from "@/lib/finance/access";
import { formatPeso } from "@/lib/money";
import type { ExpenseInput } from "@/lib/validation/schemas";
import type { ExpenseRecord } from "@/types/models";

const col = () => adminDb().collection("expenses");

export function toExpense(id: string, d: DocumentData): ExpenseRecord {
  return {
    id,
    familyId: d.familyId,
    name: d.name,
    category: d.category,
    amount: d.amount,
    date: d.date,
    paidBy: d.paidBy,
    description: d.description ?? "",
    createdBy: d.createdBy,
    createdByName: d.createdByName ?? "",
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

/** Expenses dated between two dates, inclusive ("YYYY-MM-DD"), newest first. */
export async function listExpenses(range: { from: string; to: string }): Promise<ExpenseRecord[]> {
  const snap = await col()
    .where("familyId", "==", env.familyId)
    .where("date", ">=", range.from)
    .where("date", "<=", range.to)
    .orderBy("date", "desc")
    .get();
  return snap.docs.map((d) => toExpense(d.id, d.data()));
}

export async function getExpense(id: string): Promise<ExpenseRecord | null> {
  const snap = await col().doc(id).get();
  if (!snap.exists || snap.data()!.familyId !== env.familyId) return null;
  return toExpense(snap.id, snap.data()!);
}

async function requireActiveMember(id: string) {
  const member = await getFamilyMember(id);
  if (!member) throw new AppError("That family member does not exist.");
  if (member.status !== "active") throw new AppError(`${member.fullName} is inactive.`);
  return member;
}

export async function createExpense(actor: Actor, input: ExpenseInput): Promise<string> {
  const paidBy = memberForWrite(actor, input.paidBy, "expenses");
  await requireActiveMember(paidBy);
  const ref = col().doc();
  await adminDb().runTransaction(async (t) => {
    await reserveFunds(t, input.amount, input.date);
    t.set(ref, {
      familyId: env.familyId,
      name: input.name,
      category: input.category,
      amount: input.amount,
      date: input.date,
      paidBy,
      description: input.description,
      createdBy: actor.uid,
      createdByName: actor.fullName,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await writeAudit(actor, {
    action: "create",
    module: "expenses",
    description: `Recorded expense "${input.name}" ${formatPeso(input.amount)} (${input.category}) on ${input.date}`,
    targetId: ref.id,
  });
  return ref.id;
}

export async function updateExpense(actor: Actor, id: string, input: ExpenseInput): Promise<void> {
  const existing = await getExpense(id);
  if (!existing) throw new AppError("Expense not found.");
  assertCanModify(actor, existing);
  const paidBy = memberForWrite(actor, input.paidBy, "expenses");
  if (paidBy !== existing.paidBy) await requireActiveMember(paidBy);
  // Only the extra money needs to be available. An expense dated before the opening balance
  // was never counted, so moving it after that date spends its whole amount.
  const opening = await getOpeningBalance();
  const counted = (date: string, amount: number) => (opening.date && date < opening.date ? 0 : amount);
  await adminDb().runTransaction(async (t) => {
    const snap = await t.get(col().doc(id));
    if (!snap.exists) throw new AppError("Expense not found.");
    const extra = counted(input.date, input.amount) - counted(snap.data()!.date, snap.data()!.amount);
    await reserveFunds(t, extra, input.date);
    t.update(col().doc(id), {
      name: input.name,
      category: input.category,
      amount: input.amount,
      date: input.date,
      paidBy,
      description: input.description,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await writeAudit(actor, {
    action: "update",
    module: "expenses",
    description: `Updated expense "${input.name}": ${formatPeso(existing.amount)} → ${formatPeso(input.amount)} (${input.date})`,
    targetId: id,
  });
}

export async function deleteExpense(actor: Actor, id: string): Promise<void> {
  const existing = await getExpense(id);
  if (!existing) throw new AppError("Expense not found.");
  assertCanModify(actor, existing);
  await col().doc(id).delete();
  await writeAudit(actor, {
    action: "delete",
    module: "expenses",
    description: `Deleted expense "${existing.name}" ${formatPeso(existing.amount)} dated ${existing.date}`,
    targetId: id,
  });
}

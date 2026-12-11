import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { iso } from "@/lib/firebase/serialize";
import { writeAudit } from "@/lib/data/audit";
import { getFamilyMember } from "@/lib/data/family-members";
import { assertCanModify, memberForWrite, type Actor } from "@/lib/finance/access";
import { formatPeso } from "@/lib/money";
import type { IncomeInput } from "@/lib/validation/schemas";
import type { IncomeRecord } from "@/types/models";

const col = () => adminDb().collection("incomeTransactions");

export function toIncome(id: string, d: DocumentData): IncomeRecord {
  return {
    id,
    familyId: d.familyId,
    familyMemberId: d.familyMemberId,
    category: d.category,
    amount: d.amount,
    date: d.date,
    description: d.description ?? "",
    createdBy: d.createdBy,
    createdByName: d.createdByName ?? "",
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

/** Income received between two dates, inclusive ("YYYY-MM-DD"), newest first. */
export async function listIncome(range: { from: string; to: string }): Promise<IncomeRecord[]> {
  const snap = await col()
    .where("familyId", "==", env.familyId)
    .where("date", ">=", range.from)
    .where("date", "<=", range.to)
    .orderBy("date", "desc")
    .get();
  return snap.docs.map((d) => toIncome(d.id, d.data()));
}

export async function getIncome(id: string): Promise<IncomeRecord | null> {
  const snap = await col().doc(id).get();
  if (!snap.exists || snap.data()!.familyId !== env.familyId) return null;
  return toIncome(snap.id, snap.data()!);
}

async function requireActiveMember(id: string) {
  const member = await getFamilyMember(id);
  if (!member) throw new AppError("That family member does not exist.");
  if (member.status !== "active") throw new AppError(`${member.fullName} is inactive.`);
  return member;
}

export async function createIncome(actor: Actor, input: IncomeInput): Promise<string> {
  const memberId = memberForWrite(actor, input.familyMemberId, "income");
  const member = await requireActiveMember(memberId);
  const ref = col().doc();
  await ref.set({
    familyId: env.familyId,
    familyMemberId: memberId,
    category: input.category,
    amount: input.amount,
    date: input.date,
    description: input.description,
    createdBy: actor.uid,
    createdByName: actor.fullName,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "create",
    module: "income",
    description: `Recorded ${formatPeso(input.amount)} ${input.category} income for ${member.fullName} on ${input.date}`,
    targetId: ref.id,
  });
  return ref.id;
}

export async function updateIncome(actor: Actor, id: string, input: IncomeInput): Promise<void> {
  const existing = await getIncome(id);
  if (!existing) throw new AppError("Income record not found.");
  assertCanModify(actor, existing);
  const memberId = memberForWrite(actor, input.familyMemberId, "income");
  // A member may keep an inactive profile on an old record; only changes must target an active one.
  const member =
    memberId === existing.familyMemberId ? await getFamilyMember(memberId) : await requireActiveMember(memberId);
  await col().doc(id).update({
    familyMemberId: memberId,
    category: input.category,
    amount: input.amount,
    date: input.date,
    description: input.description,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "update",
    module: "income",
    description: `Updated income for ${member?.fullName ?? "a member"}: ${formatPeso(existing.amount)} → ${formatPeso(input.amount)} (${input.date})`,
    targetId: id,
  });
}

export async function deleteIncome(actor: Actor, id: string): Promise<void> {
  const existing = await getIncome(id);
  if (!existing) throw new AppError("Income record not found.");
  assertCanModify(actor, existing);
  await col().doc(id).delete();
  await writeAudit(actor, {
    action: "delete",
    module: "income",
    description: `Deleted ${formatPeso(existing.amount)} ${existing.category} income dated ${existing.date}`,
    targetId: id,
  });
}

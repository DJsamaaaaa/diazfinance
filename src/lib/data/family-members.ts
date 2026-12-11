import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { iso } from "@/lib/firebase/serialize";
import { writeAudit, type AuditActor } from "@/lib/data/audit";
import type { FamilyMemberInput } from "@/lib/validation/schemas";
import type { FamilyMemberRecord } from "@/types/models";

const col = () => adminDb().collection("familyMembers");

export function toFamilyMember(id: string, d: DocumentData): FamilyMemberRecord {
  return {
    id,
    familyId: d.familyId,
    fullName: d.fullName,
    relationship: d.relationship,
    phone: d.phone ?? "",
    email: d.email ?? "",
    status: d.status,
    userId: d.userId ?? null,
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

export async function listFamilyMembers(): Promise<FamilyMemberRecord[]> {
  // Single-field filter only (no composite index); a family is a handful of docs.
  const snap = await col().where("familyId", "==", env.familyId).get();
  return snap.docs
    .map((d) => toFamilyMember(d.id, d.data()))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function getFamilyMember(id: string): Promise<FamilyMemberRecord | null> {
  const snap = await col().doc(id).get();
  if (!snap.exists) return null;
  const data = snap.data()!;
  if (data.familyId !== env.familyId) return null;
  return toFamilyMember(snap.id, data);
}

export async function createFamilyMember(
  actor: AuditActor,
  input: FamilyMemberInput,
): Promise<string> {
  const ref = col().doc();
  await ref.set({
    familyId: env.familyId,
    fullName: input.fullName,
    relationship: input.relationship,
    phone: input.phone,
    email: input.email,
    status: input.status,
    userId: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "create",
    module: "familyMembers",
    description: `Added family member "${input.fullName}" (${input.relationship})`,
    targetId: ref.id,
  });
  return ref.id;
}

export async function updateFamilyMember(
  actor: AuditActor,
  id: string,
  input: FamilyMemberInput,
): Promise<void> {
  const existing = await getFamilyMember(id);
  if (!existing) throw new AppError("Family member not found.");
  await col().doc(id).update({
    fullName: input.fullName,
    relationship: input.relationship,
    phone: input.phone,
    email: input.email,
    status: input.status,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "update",
    module: "familyMembers",
    description: `Updated family member "${input.fullName}"`,
    targetId: id,
  });
}

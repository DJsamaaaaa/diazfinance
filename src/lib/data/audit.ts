import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";

export type AuditModule =
  | "users"
  | "familyMembers"
  | "income"
  | "expenses"
  | "bills"
  | "savings"
  | "settings"
  | "auth";

export type AuditActor = { uid: string; fullName: string };

/**
 * Appends an immutable audit entry. Descriptions must never contain passwords,
 * tokens or other secrets — callers pass human-readable summaries only.
 */
export async function writeAudit(
  actor: AuditActor,
  entry: { action: string; module: AuditModule; description: string; targetId?: string },
): Promise<void> {
  await adminDb()
    .collection("auditLogs")
    .add({
      familyId: env.familyId,
      userId: actor.uid,
      userName: actor.fullName,
      action: entry.action,
      module: entry.module,
      description: entry.description.slice(0, 500),
      targetId: entry.targetId ?? null,
      createdAt: FieldValue.serverTimestamp(),
    });
}

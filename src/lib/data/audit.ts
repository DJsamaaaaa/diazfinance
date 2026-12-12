import "server-only";
import { FieldValue, Timestamp, type Query } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { iso } from "@/lib/firebase/serialize";
import { addDays } from "@/lib/finance/dates";
import type { AuditModule } from "@/lib/audit-modules";
import type { AuditEntry } from "@/types/models";

export type { AuditModule };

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

// ---- reading (admin-only viewer) -----------------------------------------------------

export const AUDIT_PAGE_SIZE = 50;

export type AuditFilter = {
  userId?: string;
  module?: string;
  /** Inclusive calendar dates ("YYYY-MM-DD"), read as Philippine days. */
  from?: string;
  to?: string;
  /** Opaque cursor from a previous page: entries strictly older than it. */
  before?: string;
};

/** The household's day starts at 00:00 Philippine time (UTC+8, no daylight saving). */
const startOfDay = (date: string) => new Date(`${date}T00:00:00+08:00`);

function encodeCursor(t: Timestamp) {
  return `${t.seconds}_${t.nanoseconds}`;
}
function decodeCursor(value: string): Timestamp | null {
  const m = /^(\d{1,12})_(\d{1,9})$/.exec(value);
  return m ? new Timestamp(Number(m[1]), Number(m[2])) : null;
}

/**
 * One page of audit entries, newest first. Every filter combination used here has a matching
 * composite index in firestore.indexes.json (familyId [+ userId] [+ module] + createdAt desc).
 */
export async function listAudit(filter: AuditFilter = {}): Promise<{ entries: AuditEntry[]; nextBefore: string | null }> {
  let q: Query = adminDb().collection("auditLogs").where("familyId", "==", env.familyId);
  if (filter.userId) q = q.where("userId", "==", filter.userId);
  if (filter.module) q = q.where("module", "==", filter.module);
  if (filter.from) q = q.where("createdAt", ">=", Timestamp.fromDate(startOfDay(filter.from)));

  // Upper bound: the end of the "to" day, or the cursor if that is earlier.
  const upper: Timestamp[] = [];
  if (filter.to) upper.push(Timestamp.fromDate(startOfDay(addDays(filter.to, 1))));
  const cursor = filter.before ? decodeCursor(filter.before) : null;
  if (cursor) upper.push(cursor);
  if (upper.length) {
    const lowest = upper.reduce((a, b) => (a.toMillis() < b.toMillis() || (a.toMillis() === b.toMillis() && a.nanoseconds <= b.nanoseconds) ? a : b));
    q = q.where("createdAt", "<", lowest);
  }

  const snap = await q.orderBy("createdAt", "desc").limit(AUDIT_PAGE_SIZE + 1).get();
  const docs = snap.docs.slice(0, AUDIT_PAGE_SIZE);
  const entries = docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      userId: x.userId as string,
      userName: (x.userName as string) ?? "",
      action: x.action as string,
      module: x.module as string,
      description: (x.description as string) ?? "",
      targetId: (x.targetId as string | null) ?? null,
      createdAt: iso(x.createdAt),
    };
  });
  const last = docs.at(-1)?.data().createdAt as Timestamp | undefined;
  return { entries, nextBefore: snap.docs.length > AUDIT_PAGE_SIZE && last ? encodeCursor(last) : null };
}

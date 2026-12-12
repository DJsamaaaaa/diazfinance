import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { iso } from "@/lib/firebase/serialize";
import { writeAudit } from "@/lib/data/audit";
import { getFamilyMember, listFamilyMembers } from "@/lib/data/family-members";
import { loanSummary, owed, type LoanSummary } from "@/lib/finance/requests";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { Actor } from "@/lib/finance/access";
import type { RepaymentInput, RequestCreateInput, RequestRespondInput } from "@/lib/validation/schemas";
import type { FamilyMemberRecord, MemberRepaymentRecord, MemberRequestRecord } from "@/types/models";

// Two collections, both written only here (Admin SDK) and unreadable from the browser:
//   memberRequests    one request from one family member to another
//   memberRepayments  every repayment on an accepted loan (voidable, like bill payments)
// A loan's running `repaidAmount` is changed in the SAME transaction as each repayment, so two
// people acting at once cannot overpay it. All queries are equality-only (no composite index).
const reqs = () => adminDb().collection("memberRequests");
const reps = () => adminDb().collection("memberRepayments");

export function toRequest(id: string, d: DocumentData): MemberRequestRecord {
  return {
    id,
    familyId: d.familyId,
    requesterMemberId: d.requesterMemberId,
    requesterName: d.requesterName,
    receiverMemberId: d.receiverMemberId,
    receiverName: d.receiverName,
    amount: d.amount,
    kind: d.kind === "loan" ? "loan" : "need",
    reason: d.reason ?? "",
    status: d.status,
    repaymentDueDate: d.repaymentDueDate ?? null,
    repaidAmount: d.repaidAmount ?? 0,
    decisionNote: d.decisionNote ?? "",
    decidedAt: d.decidedAt ? iso(d.decidedAt) : null,
    createdBy: d.createdBy,
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

export function toRepayment(id: string, d: DocumentData): MemberRepaymentRecord {
  return {
    id,
    familyId: d.familyId,
    requestId: d.requestId,
    amount: d.amount,
    date: d.date,
    note: d.note ?? "",
    voided: Boolean(d.voided),
    recordedBy: d.recordedBy,
    recordedByName: d.recordedByName ?? "",
    createdAt: iso(d.createdAt),
  };
}

const newestFirst = (a: MemberRequestRecord, b: MemberRequestRecord) => b.createdAt.localeCompare(a.createdAt);

/** Who may see a request: the two people involved, and the administrator (sees all). */
export function canSeeRequest(actor: Actor, r: Pick<MemberRequestRecord, "requesterMemberId" | "receiverMemberId">): boolean {
  if (actor.role === "admin") return true;
  return !!actor.familyMemberId && (r.requesterMemberId === actor.familyMemberId || r.receiverMemberId === actor.familyMemberId);
}

/** Requests this person may see: all of them for the administrator, otherwise only their own. */
export async function listRequestsFor(actor: Actor): Promise<MemberRequestRecord[]> {
  if (actor.role === "admin") {
    const snap = await reqs().where("familyId", "==", env.familyId).get();
    return snap.docs.map((d) => toRequest(d.id, d.data())).sort(newestFirst);
  }
  if (!actor.familyMemberId) return [];
  const [sent, received] = await Promise.all([
    reqs().where("familyId", "==", env.familyId).where("requesterMemberId", "==", actor.familyMemberId).get(),
    reqs().where("familyId", "==", env.familyId).where("receiverMemberId", "==", actor.familyMemberId).get(),
  ]);
  const byId = new Map<string, MemberRequestRecord>();
  for (const d of [...sent.docs, ...received.docs]) byId.set(d.id, toRequest(d.id, d.data()));
  return [...byId.values()].sort(newestFirst);
}

export async function getRequest(id: string): Promise<MemberRequestRecord | null> {
  const snap = await reqs().doc(id).get();
  if (!snap.exists || snap.data()!.familyId !== env.familyId) return null;
  return toRequest(snap.id, snap.data()!);
}

/** Active family members that have an active login linked, so they can actually answer. */
export async function listAskableMembers(actor: Actor): Promise<FamilyMemberRecord[]> {
  const members = await listFamilyMembers();
  return members.filter((m) => m.status === "active" && m.userId && m.id !== actor.familyMemberId);
}

function needMemberId(actor: Actor, what: string): string {
  if (!actor.familyMemberId) {
    throw new AppError(`Your login is not linked to a family member profile yet. Ask the administrator to link it before you ${what}.`);
  }
  return actor.familyMemberId;
}

export async function createRequest(actor: Actor, input: RequestCreateInput): Promise<string> {
  const me = await getFamilyMember(needMemberId(actor, "send a request"));
  if (!me || me.status !== "active") throw new AppError("Your family member profile is not active.");
  const other = await getFamilyMember(input.receiverMemberId);
  if (!other || other.status !== "active") throw new AppError("That family member is not available.");
  if (other.id === me.id) throw new AppError("You cannot send a request to yourself.");
  if (!other.userId) throw new AppError(`${other.fullName} has no login yet, so they could not see or answer a request.`);

  const ref = reqs().doc();
  await ref.set({
    familyId: env.familyId,
    requesterMemberId: me.id,
    requesterName: me.fullName,
    receiverMemberId: other.id,
    receiverName: other.fullName,
    amount: input.amount,
    kind: input.kind,
    reason: input.reason,
    status: "pending",
    repaymentDueDate: null,
    repaidAmount: 0,
    decisionNote: "",
    decidedAt: null,
    createdBy: actor.uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "request-sent",
    module: "requests",
    description: `${me.fullName} asked ${other.fullName} for ${formatPeso(input.amount)} (${
      input.kind === "need" ? "important need, no repayment" : "to be paid back"
    })`,
    targetId: ref.id,
  });
  return ref.id;
}

/** The person who was asked accepts or denies. Accepting a loan needs the repayment date. */
export async function respondToRequest(actor: Actor, input: RequestRespondInput): Promise<void> {
  const memberId = needMemberId(actor, "answer a request");
  const ref = reqs().doc(input.id);
  const accept = input.decision === "accept";
  const r = await adminDb().runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (!snap.exists || snap.data()!.familyId !== env.familyId) throw new AppError("Request not found.");
    const cur = toRequest(snap.id, snap.data()!);
    if (cur.receiverMemberId !== memberId) throw new AppError("Only the person who was asked can answer this request.");
    if (cur.status !== "pending") throw new AppError("This request was already answered or cancelled.");
    if (accept && cur.kind === "loan" && !input.repaymentDate) {
      throw new AppError("Choose the date the money should be paid back.");
    }
    t.update(ref, {
      status: accept ? "accepted" : "denied",
      repaymentDueDate: accept && cur.kind === "loan" ? input.repaymentDate : null,
      decisionNote: input.note,
      decidedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return cur;
  });
  await writeAudit(actor, {
    action: accept ? "request-accepted" : "request-denied",
    module: "requests",
    description: accept
      ? `${r.receiverName} accepted ${r.requesterName}'s request for ${formatPeso(r.amount)}${
          r.kind === "loan" ? `, to be paid back by ${formatDate(input.repaymentDate!)}` : " (a gift, no repayment)"
        }`
      : `${r.receiverName} denied ${r.requesterName}'s request for ${formatPeso(r.amount)}`,
    targetId: r.id,
  });
}

/** The person who asked can withdraw a request nobody has answered yet. */
export async function cancelRequest(actor: Actor, id: string): Promise<void> {
  const memberId = needMemberId(actor, "cancel a request");
  const ref = reqs().doc(id);
  const r = await adminDb().runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (!snap.exists || snap.data()!.familyId !== env.familyId) throw new AppError("Request not found.");
    const cur = toRequest(snap.id, snap.data()!);
    if (cur.requesterMemberId !== memberId) throw new AppError("Only the person who sent this request can cancel it.");
    if (cur.status !== "pending") throw new AppError("This request was already answered, so it cannot be cancelled.");
    t.update(ref, { status: "cancelled", decidedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    return cur;
  });
  await writeAudit(actor, {
    action: "request-cancelled",
    module: "requests",
    description: `${r.requesterName} cancelled the request to ${r.receiverName} for ${formatPeso(r.amount)}`,
    targetId: r.id,
  });
}

/** The lender (or the administrator) records money paid back. Partial payments are fine. */
const canRecord = (actor: Actor, r: MemberRequestRecord) =>
  actor.role === "admin" || (!!actor.familyMemberId && r.receiverMemberId === actor.familyMemberId);

export async function recordRepayment(actor: Actor, input: RepaymentInput): Promise<string> {
  const ref = reqs().doc(input.requestId);
  const payRef = reps().doc();
  const r = await adminDb().runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (!snap.exists || snap.data()!.familyId !== env.familyId) throw new AppError("Request not found.");
    const cur = toRequest(snap.id, snap.data()!);
    if (!canRecord(actor, cur)) throw new AppError("Only the person who lent the money (or the administrator) can record a repayment.");
    if (cur.status !== "accepted" || cur.kind !== "loan") throw new AppError("Only an accepted loan can be repaid.");
    const left = owed(cur);
    if (left === 0) throw new AppError("This loan is already fully repaid.");
    if (input.amount > left) throw new AppError(`Only ${formatPeso(left)} is still owed, so you cannot record more than that.`);
    t.set(payRef, {
      familyId: env.familyId,
      requestId: cur.id,
      amount: input.amount,
      date: input.date,
      note: input.note,
      voided: false,
      recordedBy: actor.uid,
      recordedByName: actor.fullName,
      createdAt: FieldValue.serverTimestamp(),
    });
    t.update(ref, { repaidAmount: FieldValue.increment(input.amount), updatedAt: FieldValue.serverTimestamp() });
    return cur;
  });
  await writeAudit(actor, {
    action: "repayment",
    module: "requests",
    description: `${r.requesterName} repaid ${formatPeso(input.amount)} to ${r.receiverName} (${formatDate(input.date)})`,
    targetId: payRef.id,
  });
  return payRef.id;
}

/** Marks a mistaken repayment as void; the loan owes that amount again. */
export async function voidRepayment(actor: Actor, id: string): Promise<void> {
  const payRef = reps().doc(id);
  const result = await adminDb().runTransaction(async (t) => {
    const paySnap = await t.get(payRef);
    if (!paySnap.exists || paySnap.data()!.familyId !== env.familyId) throw new AppError("Repayment not found.");
    const pay = toRepayment(paySnap.id, paySnap.data()!);
    const reqRef = reqs().doc(pay.requestId);
    const reqSnap = await t.get(reqRef);
    if (!reqSnap.exists) throw new AppError("Request not found.");
    const cur = toRequest(reqSnap.id, reqSnap.data()!);
    if (!canRecord(actor, cur)) throw new AppError("Only the person who lent the money (or the administrator) can void a repayment.");
    if (pay.voided) throw new AppError("This repayment is already voided.");
    t.update(payRef, { voided: true });
    t.update(reqRef, { repaidAmount: FieldValue.increment(-pay.amount), updatedAt: FieldValue.serverTimestamp() });
    return { pay, cur };
  });
  await writeAudit(actor, {
    action: "repayment-voided",
    module: "requests",
    description: `Voided a repayment of ${formatPeso(result.pay.amount)} from ${result.cur.requesterName} to ${result.cur.receiverName} (${formatDate(result.pay.date)})`,
    targetId: id,
  });
}

/** Repayments of one loan, newest first. Only the two people involved and the administrator may look. */
export async function listRepayments(actor: Actor, requestId: string): Promise<MemberRepaymentRecord[]> {
  const r = await getRequest(requestId);
  if (!r || !canSeeRequest(actor, r)) throw new AppError("Request not found.");
  const snap = await reps().where("familyId", "==", env.familyId).where("requestId", "==", requestId).get();
  return snap.docs
    .map((d) => toRepayment(d.id, d.data()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

/** Dashboard figures for one person; null when their login is not linked to a profile. */
export async function getLoanSummary(actor: Actor, today: string): Promise<LoanSummary | null> {
  if (!actor.familyMemberId) return null;
  return loanSummary(await listRequestsFor(actor), actor.familyMemberId, today);
}

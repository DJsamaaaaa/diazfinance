import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { iso } from "@/lib/firebase/serialize";
import { writeAudit } from "@/lib/data/audit";
import { checkFunds } from "@/lib/data/funds";
import { checkNewBill, getInstance, stageNewBill, stagePayment } from "@/lib/data/bills";
import { outstanding, sum } from "@/lib/finance/calc";
import type { Actor } from "@/lib/finance/access";
import { formatPeso } from "@/lib/money";
import type { BillCreateInput, BillPaymentInput } from "@/lib/validation/schemas";
import type { BillRequestRecord, PaymentRequestRecord } from "@/types/models";

// Bills added by family members wait here until the administrator approves them. Keeping them in
// their own collection means an unapproved bill can never reach totals, reminders or monthly
// generation. Approving creates the real bill in the SAME transaction that marks the request.
const col = () => adminDb().collection("billRequests");

export function toBillRequest(id: string, d: DocumentData): BillRequestRecord {
  return {
    id,
    familyId: d.familyId,
    name: d.name,
    category: d.category,
    expectedAmount: d.expectedAmount,
    recurrence: d.recurrence,
    dueDate: d.dueDate,
    assignedMemberId: d.assignedMemberId ?? null,
    description: d.description ?? "",
    status: d.status,
    requestedBy: d.requestedBy,
    requestedByName: d.requestedByName ?? "",
    decisionNote: d.decisionNote ?? "",
    decidedByName: d.decidedByName ?? "",
    decidedAt: d.decidedAt ? iso(d.decidedAt) : null,
    billId: d.billId ?? null,
    createdAt: iso(d.createdAt),
  };
}

/** The administrator sees every submission; a member sees only their own. */
export async function listBillRequests(actor: Actor): Promise<BillRequestRecord[]> {
  let q = col().where("familyId", "==", env.familyId);
  if (actor.role !== "admin") q = q.where("requestedBy", "==", actor.uid);
  const snap = await q.get();
  return snap.docs.map((d) => toBillRequest(d.id, d.data())).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function submitBillRequest(actor: Actor, input: BillCreateInput): Promise<string> {
  await checkNewBill(input);
  const ref = col().doc();
  await ref.set({
    familyId: env.familyId,
    name: input.name,
    category: input.category,
    expectedAmount: input.expectedAmount,
    recurrence: input.recurrence,
    dueDate: input.dueDate,
    assignedMemberId: input.assignedMemberId,
    description: input.description,
    status: "pending",
    requestedBy: actor.uid,
    requestedByName: actor.fullName,
    decisionNote: "",
    decidedByName: "",
    decidedAt: null,
    billId: null,
    createdAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "bill-submitted",
    module: "bills",
    description: `Submitted bill "${input.name}" (${formatPeso(input.expectedAmount)}) for approval`,
    targetId: ref.id,
  });
  return ref.id;
}

function pendingOrThrow(snap: FirebaseFirestore.DocumentSnapshot): BillRequestRecord {
  if (!snap.exists || snap.data()!.familyId !== env.familyId) throw new AppError("That submitted bill was not found.");
  const cur = toBillRequest(snap.id, snap.data()!);
  if (cur.status !== "pending") throw new AppError("This bill was already approved, rejected or withdrawn.");
  return cur;
}

const decision = (actor: Actor, status: "approved" | "rejected" | "cancelled", extra: DocumentData = {}) => ({
  status,
  decidedByName: actor.fullName,
  decidedAt: FieldValue.serverTimestamp(),
  ...extra,
});

function mustBeAdmin(actor: Actor) {
  if (actor.role !== "admin") throw new AppError("Only the administrator can approve or reject bills.");
}

/** Creates the real bill and returns its id. */
export async function approveBillRequest(actor: Actor, id: string): Promise<string> {
  mustBeAdmin(actor);
  const ref = col().doc(id);
  const before = pendingOrThrow(await ref.get());
  const input: BillCreateInput = {
    name: before.name,
    category: before.category as BillCreateInput["category"],
    expectedAmount: before.expectedAmount,
    recurrence: before.recurrence,
    dueDate: before.dueDate,
    assignedMemberId: before.assignedMemberId,
    description: before.description,
  };
  await checkNewBill(input); // the responsible member or the date may no longer be valid

  const billId = await adminDb().runTransaction(async (t) => {
    pendingOrThrow(await t.get(ref)); // someone else may have decided it meanwhile
    const newId = stageNewBill(t, before.requestedBy, input);
    t.update(ref, decision(actor, "approved", { billId: newId }));
    return newId;
  });
  await writeAudit(actor, {
    action: "bill-approved",
    module: "bills",
    description: `Approved bill "${before.name}" (${formatPeso(before.expectedAmount)}) submitted by ${before.requestedByName}`,
    targetId: billId,
  });
  return billId;
}

export async function rejectBillRequest(actor: Actor, id: string, note: string): Promise<void> {
  mustBeAdmin(actor);
  const ref = col().doc(id);
  const reason = note.trim().slice(0, 300);
  const r = await adminDb().runTransaction(async (t) => {
    const cur = pendingOrThrow(await t.get(ref));
    t.update(ref, decision(actor, "rejected", { decisionNote: reason }));
    return cur;
  });
  await writeAudit(actor, {
    action: "bill-rejected",
    module: "bills",
    description: `Rejected bill "${r.name}" submitted by ${r.requestedByName}${reason ? `: ${reason}` : ""}`,
    targetId: id,
  });
}

/** The person who submitted it can withdraw it while it is still waiting. */
export async function cancelBillRequest(actor: Actor, id: string): Promise<void> {
  const ref = col().doc(id);
  const r = await adminDb().runTransaction(async (t) => {
    const cur = pendingOrThrow(await t.get(ref));
    if (cur.requestedBy !== actor.uid) throw new AppError("You can only withdraw a bill you submitted.");
    t.update(ref, decision(actor, "cancelled"));
    return cur;
  });
  await writeAudit(actor, {
    action: "bill-withdrawn",
    module: "bills",
    description: `Withdrew submitted bill "${r.name}"`,
    targetId: id,
  });
}

// ---- member payments, waiting for approval --------------------------------------------
// Same idea as submitted bills: a member's payment sits here and touches nothing until the
// administrator approves it. Approval writes the real payment in the same transaction.
const payCol = () => adminDb().collection("billPaymentRequests");

export function toPaymentRequest(id: string, d: DocumentData): PaymentRequestRecord {
  return {
    id,
    familyId: d.familyId,
    instanceId: d.instanceId,
    billName: d.billName,
    amount: d.amount,
    paymentDate: d.paymentDate,
    method: d.method,
    referenceNumber: d.referenceNumber ?? "",
    notes: d.notes ?? "",
    status: d.status,
    requestedBy: d.requestedBy,
    requestedByName: d.requestedByName ?? "",
    decisionNote: d.decisionNote ?? "",
    decidedByName: d.decidedByName ?? "",
    decidedAt: d.decidedAt ? iso(d.decidedAt) : null,
    createdAt: iso(d.createdAt),
  };
}

/** The administrator sees every submitted payment; a member sees only their own. */
export async function listPaymentRequests(actor: Actor): Promise<PaymentRequestRecord[]> {
  let q = payCol().where("familyId", "==", env.familyId);
  if (actor.role !== "admin") q = q.where("requestedBy", "==", actor.uid);
  const snap = await q.get();
  return snap.docs.map((d) => toPaymentRequest(d.id, d.data())).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function submitPaymentRequest(actor: Actor, input: BillPaymentInput): Promise<string> {
  const inst = await getInstance(input.instanceId);
  if (!inst) throw new AppError("Bill not found.");
  const snap = await payCol().where("familyId", "==", env.familyId).where("instanceId", "==", inst.id).get();
  const waiting = sum(snap.docs.filter((d) => d.data().status === "pending").map((d) => d.data().amount as number));
  const left = outstanding(inst) - waiting;
  if (left <= 0) throw new AppError("This bill is already paid, or payments waiting for approval already cover it.");
  if (input.amount > left) {
    throw new AppError(`Only ${formatPeso(left)} is left to pay${waiting > 0 ? " after payments already waiting" : ""}.`);
  }

  await checkFunds(input.amount, input.paymentDate);

  const ref = payCol().doc();
  await ref.set({
    familyId: env.familyId,
    instanceId: inst.id,
    billName: inst.name,
    amount: input.amount,
    paymentDate: input.paymentDate,
    method: input.method,
    referenceNumber: input.referenceNumber,
    notes: input.notes,
    status: "pending",
    requestedBy: actor.uid,
    requestedByName: actor.fullName,
    decisionNote: "",
    decidedByName: "",
    decidedAt: null,
    createdAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "payment-submitted",
    module: "bills",
    description: `Submitted a ${formatPeso(input.amount)} payment on "${inst.name}" for approval`,
    targetId: ref.id,
  });
  return ref.id;
}

function pendingPaymentOrThrow(snap: FirebaseFirestore.DocumentSnapshot): PaymentRequestRecord {
  if (!snap.exists || snap.data()!.familyId !== env.familyId) throw new AppError("That submitted payment was not found.");
  const cur = toPaymentRequest(snap.id, snap.data()!);
  if (cur.status !== "pending") throw new AppError("This payment was already approved, rejected or withdrawn.");
  return cur;
}

export async function approvePaymentRequest(actor: Actor, id: string): Promise<void> {
  mustBeAdmin(actor);
  const ref = payCol().doc(id);
  const r = await adminDb().runTransaction(async (t) => {
    const cur = pendingPaymentOrThrow(await t.get(ref));
    await stagePayment(
      t,
      { uid: cur.requestedBy, fullName: cur.requestedByName },
      {
        instanceId: cur.instanceId,
        amount: cur.amount,
        paymentDate: cur.paymentDate,
        method: cur.method as BillPaymentInput["method"],
        referenceNumber: cur.referenceNumber,
        notes: cur.notes,
      },
    );
    t.update(ref, decision(actor, "approved"));
    return cur;
  });
  await writeAudit(actor, {
    action: "payment-approved",
    module: "bills",
    description: `Approved ${r.requestedByName}'s ${formatPeso(r.amount)} payment on "${r.billName}" dated ${r.paymentDate}`,
    targetId: r.instanceId,
  });
}

export async function rejectPaymentRequest(actor: Actor, id: string, note: string): Promise<void> {
  mustBeAdmin(actor);
  const ref = payCol().doc(id);
  const reason = note.trim().slice(0, 300);
  const r = await adminDb().runTransaction(async (t) => {
    const cur = pendingPaymentOrThrow(await t.get(ref));
    t.update(ref, decision(actor, "rejected", { decisionNote: reason }));
    return cur;
  });
  await writeAudit(actor, {
    action: "payment-rejected",
    module: "bills",
    description: `Rejected ${r.requestedByName}'s ${formatPeso(r.amount)} payment on "${r.billName}"${reason ? `: ${reason}` : ""}`,
    targetId: id,
  });
}

export async function cancelPaymentRequest(actor: Actor, id: string): Promise<void> {
  const ref = payCol().doc(id);
  const r = await adminDb().runTransaction(async (t) => {
    const cur = pendingPaymentOrThrow(await t.get(ref));
    if (cur.requestedBy !== actor.uid) throw new AppError("You can only withdraw a payment you submitted.");
    t.update(ref, decision(actor, "cancelled"));
    return cur;
  });
  await writeAudit(actor, {
    action: "payment-withdrawn",
    module: "bills",
    description: `Withdrew a submitted payment on "${r.billName}"`,
    targetId: id,
  });
}

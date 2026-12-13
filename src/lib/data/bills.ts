import "server-only";
import { FieldValue, type DocumentData, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { iso } from "@/lib/firebase/serialize";
import { writeAudit } from "@/lib/data/audit";
import { reserveFunds } from "@/lib/data/funds";
import { getFamilyMember } from "@/lib/data/family-members";
import type { Actor } from "@/lib/finance/access";
import { billInstanceId, outstanding } from "@/lib/finance/calc";
import { addMonths, currentMonth, dueDateIn, monthRange } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { BillCreateInput, BillPaymentInput, BillUpdateInput } from "@/lib/validation/schemas";
import type { BillInstanceRecord, BillPaymentRecord, BillRecord } from "@/types/models";

// Three collections, deliberately separate:
//   bills          what recurs / what is owed in principle (the definition)
//   billInstances  what is owed for one bill in one month, with a running paidAmount
//   billPayments   every payment ever made (voided, never deleted, so history stays)
const bills = () => adminDb().collection("bills");
const instances = () => adminDb().collection("billInstances");
const payments = () => adminDb().collection("billPayments");

/** Past due dates further back than this are refused, so a typo can't spawn years of overdue bills. */
const MAX_BACKFILL_MONTHS = 12;

// ---- mapping -----------------------------------------------------------------

export function toBill(id: string, d: DocumentData): BillRecord {
  return {
    id,
    familyId: d.familyId,
    name: d.name,
    category: d.category,
    expectedAmount: d.expectedAmount,
    recurrence: d.recurrence,
    dueDay: d.dueDay ?? null,
    startMonth: d.startMonth,
    dueDate: d.dueDate ?? null,
    assignedMemberId: d.assignedMemberId ?? null,
    description: d.description ?? "",
    active: Boolean(d.active),
    createdBy: d.createdBy,
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

export function toInstance(id: string, d: DocumentData): BillInstanceRecord {
  return {
    id,
    familyId: d.familyId,
    billId: d.billId,
    name: d.name,
    category: d.category,
    month: d.month,
    dueDate: d.dueDate,
    expectedAmount: d.expectedAmount,
    paidAmount: d.paidAmount,
    assignedMemberId: d.assignedMemberId ?? null,
    settled: Boolean(d.settled),
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

export function toPayment(id: string, d: DocumentData): BillPaymentRecord {
  return {
    id,
    familyId: d.familyId,
    billInstanceId: d.billInstanceId,
    billId: d.billId,
    amount: d.amount,
    paymentDate: d.paymentDate,
    method: d.method,
    referenceNumber: d.referenceNumber ?? "",
    notes: d.notes ?? "",
    recordedBy: d.recordedBy,
    recordedByName: d.recordedByName ?? "",
    voided: Boolean(d.voided),
    createdAt: iso(d.createdAt),
  };
}

function newInstanceData(bill: BillRecord, month: string) {
  return {
    familyId: env.familyId,
    billId: bill.id,
    name: bill.name,
    category: bill.category,
    month,
    dueDate: bill.recurrence === "monthly" ? dueDateIn(month, bill.dueDay ?? 1) : bill.dueDate!,
    expectedAmount: bill.expectedAmount,
    paidAmount: 0,
    assignedMemberId: bill.assignedMemberId,
    settled: false,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
}

// ---- reads -------------------------------------------------------------------

export async function listBills(): Promise<BillRecord[]> {
  const snap = await bills().where("familyId", "==", env.familyId).get();
  return snap.docs
    .map((d) => toBill(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function getBill(id: string): Promise<BillRecord | null> {
  const snap = await bills().doc(id).get();
  if (!snap.exists || snap.data()!.familyId !== env.familyId) return null;
  return toBill(snap.id, snap.data()!);
}

/**
 * Everything owed for a month: that month's instances plus anything from earlier
 * months that is still unpaid (carried over), sorted by due date.
 */
export async function listInstancesForMonth(month: string): Promise<BillInstanceRecord[]> {
  const { from } = monthRange(month);
  const [inMonth, unsettled] = await Promise.all([
    instances().where("familyId", "==", env.familyId).where("month", "==", month).get(),
    instances().where("familyId", "==", env.familyId).where("settled", "==", false).get(),
  ]);
  const byId = new Map<string, BillInstanceRecord>();
  for (const d of inMonth.docs) byId.set(d.id, toInstance(d.id, d.data()));
  for (const d of unsettled.docs) {
    const inst = toInstance(d.id, d.data());
    if (inst.dueDate < from) byId.set(inst.id, inst); // carried over from an earlier month
  }
  return [...byId.values()].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name),
  );
}

/** Every instance that still has something owed, whatever its month. */
export async function listUnsettledInstances(): Promise<BillInstanceRecord[]> {
  const snap = await instances().where("familyId", "==", env.familyId).where("settled", "==", false).get();
  return snap.docs
    .map((d) => toInstance(d.id, d.data()))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
}

/** Bill instances by id (missing ones are skipped); used to label payments in reports. */
export async function listInstancesByIds(ids: readonly string[]): Promise<BillInstanceRecord[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const docs = await adminDb().getAll(...unique.map((id) => instances().doc(id)));
  return docs
    .filter((d) => d.exists && d.data()!.familyId === env.familyId)
    .map((d) => toInstance(d.id, d.data()!));
}

/** Non-voided payments dated within the range (for "paid this month" totals). */
export async function listPaymentsInRange(range: { from: string; to: string }): Promise<BillPaymentRecord[]> {
  const snap = await payments()
    .where("familyId", "==", env.familyId)
    .where("paymentDate", ">=", range.from)
    .where("paymentDate", "<=", range.to)
    .orderBy("paymentDate", "desc")
    .get();
  return snap.docs.map((d) => toPayment(d.id, d.data())).filter((p) => !p.voided);
}

/** Full payment history of one bill instance, including voided entries, newest first. */
export async function listPaymentsForInstance(instanceId: string): Promise<BillPaymentRecord[]> {
  const snap = await payments()
    .where("familyId", "==", env.familyId)
    .where("billInstanceId", "==", instanceId)
    .get();
  return snap.docs
    .map((d) => toPayment(d.id, d.data()))
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt));
}

// ---- definitions ---------------------------------------------------------------

async function checkAssignee(id: string | null) {
  if (!id) return;
  if (!(await getFamilyMember(id))) throw new AppError("The assigned family member does not exist.");
}

/** Anything that can stage a document write: a batch or a transaction. */
type Writer = { set(ref: DocumentReference, data: DocumentData): unknown };

/** The checks a new bill must pass, shared by direct creation and member submissions. */
export async function checkNewBill(input: BillCreateInput): Promise<void> {
  await checkAssignee(input.assignedMemberId);
  if (input.dueDate.slice(0, 7) < addMonths(currentMonth(), -MAX_BACKFILL_MONTHS)) {
    throw new AppError(`The first due date can be at most ${MAX_BACKFILL_MONTHS} months in the past.`);
  }
}

/** Stages the definition and every instance already due onto `writer`; returns the new bill id. */
export function stageNewBill(writer: Writer, createdBy: string, input: BillCreateInput): string {
  const now = currentMonth();
  const startMonth = input.dueDate.slice(0, 7);
  const ref = bills().doc();
  const monthly = input.recurrence === "monthly";
  const base = {
    familyId: env.familyId,
    name: input.name,
    category: input.category,
    expectedAmount: input.expectedAmount,
    recurrence: input.recurrence,
    dueDay: monthly ? Number(input.dueDate.slice(8)) : null,
    startMonth,
    dueDate: monthly ? null : input.dueDate,
    assignedMemberId: input.assignedMemberId,
    description: input.description,
    active: true,
    createdBy,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  // Monthly bills backfill from the first due month up to the current one.
  const months: string[] = [];
  if (monthly) for (let m = startMonth; m <= now; m = addMonths(m, 1)) months.push(m);
  else months.push(startMonth);
  if (months.length === 0) months.push(startMonth); // first due month is still in the future

  writer.set(ref, base);
  const asRecord = toBill(ref.id, { ...base, createdAt: undefined, updatedAt: undefined });
  for (const m of months) {
    writer.set(instances().doc(billInstanceId(ref.id, monthly ? m : null)), newInstanceData(asRecord, m));
  }
  return ref.id;
}

export async function createBill(actor: Actor, input: BillCreateInput): Promise<string> {
  await checkNewBill(input);
  const batch = adminDb().batch();
  const id = stageNewBill(batch, actor.uid, input);
  await batch.commit(); // definition and instances appear together or not at all

  await writeAudit(actor, {
    action: "create",
    module: "bills",
    description: `Added ${input.recurrence === "monthly" ? "monthly" : "one-time"} bill "${input.name}" (${formatPeso(input.expectedAmount)}, due ${input.dueDate})`,
    targetId: id,
  });
  return id;
}

export async function updateBill(actor: Actor, id: string, input: BillUpdateInput): Promise<void> {
  const bill = await getBill(id);
  if (!bill) throw new AppError("Bill not found.");
  await checkAssignee(input.assignedMemberId);

  const monthly = bill.recurrence === "monthly";
  const dueDay = monthly ? (input.dueDay ?? bill.dueDay) : null;
  const dueDate = monthly ? null : (input.dueDate ?? bill.dueDate);
  if (monthly && !dueDay) throw new AppError("Enter the day of the month the bill is due.");
  if (!monthly && !dueDate) throw new AppError("Enter the due date.");

  const existing = await instances().where("familyId", "==", env.familyId).where("billId", "==", id).get();
  const now = currentMonth();
  const batch = adminDb().batch();

  const dueChanged = monthly ? dueDay !== bill.dueDay : dueDate !== bill.dueDate;
  const amountChanged = input.expectedAmount !== bill.expectedAmount;
  if (!monthly && (dueChanged || amountChanged) && existing.docs.some((d) => d.data().paidAmount > 0)) {
    throw new AppError("This bill already has payments, so its amount and due date can no longer change.");
  }

  for (const doc of existing.docs) {
    const inst = toInstance(doc.id, doc.data());
    const patch: Record<string, unknown> = {
      name: input.name,
      category: input.category,
      assignedMemberId: input.assignedMemberId,
      updatedAt: FieldValue.serverTimestamp(),
    };
    // Amount and date only move for instances that are untouched and not in the past:
    // what was already owed (or part-paid) last month stays as it was.
    if (inst.paidAmount === 0 && inst.month >= now && (dueChanged || amountChanged)) {
      patch.expectedAmount = input.expectedAmount;
      if (monthly) patch.dueDate = dueDateIn(inst.month, dueDay!);
      else {
        patch.dueDate = dueDate;
        patch.month = dueDate!.slice(0, 7);
      }
    }
    batch.update(doc.ref, patch);
  }

  batch.update(bills().doc(id), {
    name: input.name,
    category: input.category,
    expectedAmount: input.expectedAmount,
    dueDay,
    dueDate,
    ...(monthly ? {} : { startMonth: dueDate!.slice(0, 7) }),
    assignedMemberId: input.assignedMemberId,
    description: input.description,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();

  await writeAudit(actor, {
    action: "update",
    module: "bills",
    description: `Updated bill "${input.name}" (${formatPeso(input.expectedAmount)})`,
    targetId: id,
  });
}

/** Pausing a bill stops new months being generated; existing instances and history are untouched. */
export async function setBillActive(actor: Actor, id: string, active: boolean): Promise<void> {
  const bill = await getBill(id);
  if (!bill) throw new AppError("Bill not found.");
  await bills().doc(id).update({ active, updatedAt: FieldValue.serverTimestamp() });
  await writeAudit(actor, {
    action: active ? "activate" : "deactivate",
    module: "bills",
    description: `${active ? "Resumed" : "Paused"} bill "${bill.name}"`,
    targetId: id,
  });
}

export async function deleteBill(actor: Actor, id: string): Promise<void> {
  const bill = await getBill(id);
  if (!bill) throw new AppError("Bill not found.");
  const history = await payments()
    .where("familyId", "==", env.familyId)
    .where("billId", "==", id)
    .limit(1)
    .get();
  if (!history.empty) {
    throw new AppError("This bill has payment history, so it can't be deleted. Pause it instead.");
  }
  const owned = await instances().where("familyId", "==", env.familyId).where("billId", "==", id).get();
  const batch = adminDb().batch();
  owned.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(bills().doc(id));
  await batch.commit();
  await writeAudit(actor, {
    action: "delete",
    module: "bills",
    description: `Deleted bill "${bill.name}" and its ${owned.size} unpaid instance(s)`,
    targetId: id,
  });
}

// ---- recurring generation ------------------------------------------------------

/**
 * Creates the instance of every active monthly bill for `month` that does not
 * exist yet. Idempotent: instance ids are deterministic, so running it twice (or
 * while someone else does) never duplicates a bill. Runs from an admin button —
 * there is no scheduler on the free plan.
 */
export async function generateInstancesForMonth(actor: Actor, month: string): Promise<number> {
  if (month > addMonths(currentMonth(), 1)) {
    throw new AppError("Bills can only be generated up to next month.");
  }
  const snap = await bills()
    .where("familyId", "==", env.familyId)
    .where("recurrence", "==", "monthly")
    .get();
  const eligible = snap.docs
    .map((d) => toBill(d.id, d.data()))
    .filter((b) => b.active && b.startMonth <= month);
  if (eligible.length === 0) return 0;

  const refs = eligible.map((b) => instances().doc(billInstanceId(b.id, month)));
  const existing = await adminDb().getAll(...refs);
  const batch = adminDb().batch();
  let created = 0;
  existing.forEach((doc, i) => {
    if (doc.exists) return;
    batch.set(refs[i], newInstanceData(eligible[i], month));
    created++;
  });
  if (created > 0) {
    await batch.commit();
    await writeAudit(actor, {
      action: "generate",
      module: "bills",
      description: `Generated ${created} recurring bill(s) for ${month}`,
    });
  }
  return created;
}

// ---- payments --------------------------------------------------------------------

/**
 * Stages one payment inside a transaction: the payment document and the instance's running total
 * change together, and the overpayment check reads the same snapshot the write is based on.
 * Shared by the administrator's direct payments and by approved member payments.
 */
export async function stagePayment(
  t: Transaction,
  payer: { uid: string; fullName: string },
  input: BillPaymentInput,
): Promise<string> {
  const instRef = instances().doc(input.instanceId);
  const snap = await t.get(instRef);
  if (!snap.exists || snap.data()!.familyId !== env.familyId) throw new AppError("Bill not found.");
  const inst = toInstance(snap.id, snap.data()!);
  const owed = outstanding(inst);
  if (owed === 0) throw new AppError("This bill is already fully paid.");
  if (input.amount > owed) {
    throw new AppError(`That is more than the ${formatPeso(owed)} still owed on this bill.`);
  }
  await reserveFunds(t, input.amount, input.paymentDate);
  const paid = inst.paidAmount + input.amount;
  t.set(payments().doc(), {
    familyId: env.familyId,
    billInstanceId: inst.id,
    billId: inst.billId,
    amount: input.amount,
    paymentDate: input.paymentDate,
    method: input.method,
    referenceNumber: input.referenceNumber,
    notes: input.notes,
    recordedBy: payer.uid,
    recordedByName: payer.fullName,
    voided: false,
    createdAt: FieldValue.serverTimestamp(),
  });
  t.update(instRef, {
    paidAmount: paid,
    settled: paid >= inst.expectedAmount,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return inst.name;
}

export async function getInstance(id: string): Promise<BillInstanceRecord | null> {
  const snap = await instances().doc(id).get();
  if (!snap.exists || snap.data()!.familyId !== env.familyId) return null;
  return toInstance(snap.id, snap.data()!);
}

export async function recordPayment(actor: Actor, input: BillPaymentInput): Promise<void> {
  const billName = await adminDb().runTransaction((t) => stagePayment(t, actor, input));
  await writeAudit(actor, {
    action: "pay",
    module: "bills",
    description: `Recorded ${formatPeso(input.amount)} payment on "${billName}" (${input.method}) dated ${input.paymentDate}`,
    targetId: input.instanceId,
  });
}

/** Reverses a mistaken payment. The record is kept (marked voided) so history is never lost. */
export async function voidPayment(actor: Actor, paymentId: string): Promise<void> {
  const payRef = payments().doc(paymentId);
  let summary = "";
  let instanceId = "";

  await adminDb().runTransaction(async (t) => {
    const paySnap = await t.get(payRef);
    if (!paySnap.exists || paySnap.data()!.familyId !== env.familyId) throw new AppError("Payment not found.");
    const pay = toPayment(paySnap.id, paySnap.data()!);
    if (pay.voided) throw new AppError("That payment was already voided.");
    const instRef = instances().doc(pay.billInstanceId);
    const instSnap = await t.get(instRef);
    if (!instSnap.exists) throw new AppError("The bill for this payment no longer exists.");
    const inst = toInstance(instSnap.id, instSnap.data()!);
    const paid = Math.max(0, inst.paidAmount - pay.amount);
    t.update(payRef, { voided: true, voidedBy: actor.uid, voidedAt: FieldValue.serverTimestamp() });
    t.update(instRef, {
      paidAmount: paid,
      settled: paid >= inst.expectedAmount,
      updatedAt: FieldValue.serverTimestamp(),
    });
    summary = `${formatPeso(pay.amount)} payment dated ${pay.paymentDate} on "${inst.name}"`;
    instanceId = inst.id;
  });

  await writeAudit(actor, {
    action: "void",
    module: "bills",
    description: `Voided ${summary}`,
    targetId: instanceId,
  });
}

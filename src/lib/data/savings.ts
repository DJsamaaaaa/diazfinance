import "server-only";
import { AggregateField, FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { iso } from "@/lib/firebase/serialize";
import { writeAudit, type AuditActor } from "@/lib/data/audit";
import { reserveFunds } from "@/lib/data/funds";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { SavingsGoalInput, SavingsMoveInput } from "@/lib/validation/schemas";
import type { SavingsGoalRecord, SavingsGoalStatus, SavingsTransactionRecord } from "@/types/models";

// Two collections:
//   savingsGoals         the goal (name, target) with a running `savedAmount`
//   savingsTransactions  every deposit / withdrawal { familyId, goalId, type, amount (centavos), date, ... }
// The dashboard and the balance read savingsTransactions by date, so a deposit lowers the
// available balance and a withdrawal puts the money back. Savings are never expenses.
const goals = () => adminDb().collection("savingsGoals");
const col = () => adminDb().collection("savingsTransactions");

// ---- reads for the dashboard and balance ----------------------------------------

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

// ---- mapping -----------------------------------------------------------------------

export function toGoal(id: string, d: DocumentData): SavingsGoalRecord {
  return {
    id,
    familyId: d.familyId,
    name: d.name,
    targetAmount: d.targetAmount,
    targetDate: d.targetDate ?? null,
    notes: d.notes ?? "",
    status: d.status === "archived" ? "archived" : "active",
    savedAmount: d.savedAmount ?? 0,
    createdBy: d.createdBy,
    createdByName: d.createdByName ?? "",
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

export function toSavingsTransaction(id: string, d: DocumentData): SavingsTransactionRecord {
  return {
    id,
    familyId: d.familyId,
    goalId: d.goalId,
    type: d.type === "withdrawal" ? "withdrawal" : "deposit",
    amount: d.amount,
    date: d.date,
    note: d.note ?? "",
    createdBy: d.createdBy ?? "",
    createdByName: d.createdByName ?? "",
    createdAt: iso(d.createdAt),
  };
}

// ---- reads for the savings page ------------------------------------------------------

/** Every goal, active ones first, then by name. */
export async function listGoals(): Promise<SavingsGoalRecord[]> {
  const snap = await goals().where("familyId", "==", env.familyId).get();
  return snap.docs
    .map((d) => toGoal(d.id, d.data()))
    .sort(
      (a, b) =>
        Number(a.status === "archived") - Number(b.status === "archived") || a.name.localeCompare(b.name),
    );
}

export async function getGoal(id: string): Promise<SavingsGoalRecord | null> {
  const snap = await goals().doc(id).get();
  if (!snap.exists || snap.data()!.familyId !== env.familyId) return null;
  return toGoal(snap.id, snap.data()!);
}

/** Every deposit and withdrawal, newest first. A household has few; capped as a safety net. */
export async function listSavingsTransactions(limit = 1000): Promise<SavingsTransactionRecord[]> {
  const snap = await col().where("familyId", "==", env.familyId).get();
  return snap.docs
    .map((d) => toSavingsTransaction(d.id, d.data()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

// ---- goals -------------------------------------------------------------------------------

export async function createGoal(actor: AuditActor, input: SavingsGoalInput): Promise<string> {
  const ref = goals().doc();
  await ref.set({
    familyId: env.familyId,
    name: input.name,
    targetAmount: input.targetAmount,
    targetDate: input.targetDate,
    notes: input.notes,
    status: "active",
    savedAmount: 0,
    createdBy: actor.uid,
    createdByName: actor.fullName,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "create",
    module: "savings",
    description: `Created savings goal "${input.name}" with a target of ${formatPeso(input.targetAmount)}${
      input.targetDate ? ` by ${formatDate(input.targetDate)}` : ""
    }`,
    targetId: ref.id,
  });
  return ref.id;
}

export async function updateGoal(actor: AuditActor, id: string, input: SavingsGoalInput): Promise<void> {
  const existing = await getGoal(id);
  if (!existing) throw new AppError("Savings goal not found.");
  await goals().doc(id).update({
    name: input.name,
    targetAmount: input.targetAmount,
    targetDate: input.targetDate,
    notes: input.notes,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await writeAudit(actor, {
    action: "update",
    module: "savings",
    description: `Updated savings goal "${existing.name}": target ${formatPeso(existing.targetAmount)} → ${formatPeso(input.targetAmount)}`,
    targetId: id,
  });
}

export async function setGoalStatus(actor: AuditActor, id: string, status: SavingsGoalStatus): Promise<void> {
  const existing = await getGoal(id);
  if (!existing) throw new AppError("Savings goal not found.");
  await goals().doc(id).update({ status, updatedAt: FieldValue.serverTimestamp() });
  await writeAudit(actor, {
    action: status === "archived" ? "archive" : "restore",
    module: "savings",
    description: `${status === "archived" ? "Archived" : "Restored"} savings goal "${existing.name}"`,
    targetId: id,
  });
}

/** A goal with no history can be deleted. One with deposits or withdrawals can only be archived. */
export async function deleteGoal(actor: AuditActor, id: string): Promise<void> {
  const existing = await getGoal(id);
  if (!existing) throw new AppError("Savings goal not found.");
  const used = await col().where("familyId", "==", env.familyId).where("goalId", "==", id).limit(1).get();
  if (!used.empty) {
    throw new AppError("This goal has savings history, so it cannot be deleted. Archive it instead.");
  }
  await goals().doc(id).delete();
  await writeAudit(actor, {
    action: "delete",
    module: "savings",
    description: `Deleted savings goal "${existing.name}"`,
    targetId: id,
  });
}

// ---- deposits and withdrawals -------------------------------------------------------------------

/**
 * Records a deposit or withdrawal and updates the goal's running total in ONE transaction,
 * so two people acting at once can never overdraw a goal.
 */
export async function recordSavingsMove(actor: AuditActor, input: SavingsMoveInput): Promise<string> {
  const goalRef = goals().doc(input.goalId);
  const txRef = col().doc();
  const goal = await adminDb().runTransaction(async (t) => {
    const snap = await t.get(goalRef);
    if (!snap.exists || snap.data()!.familyId !== env.familyId) throw new AppError("Savings goal not found.");
    const g = toGoal(snap.id, snap.data()!);
    if (input.type === "deposit" && g.status === "archived") {
      throw new AppError("This goal is archived. Restore it before adding money.");
    }
    if (input.type === "withdrawal" && input.amount > g.savedAmount) {
      throw new AppError(`Only ${formatPeso(g.savedAmount)} is saved in this goal, so you cannot withdraw more than that.`);
    }
    if (input.type === "deposit") await reserveFunds(t, input.amount, input.date);
    t.set(txRef, {
      familyId: env.familyId,
      goalId: g.id,
      type: input.type,
      amount: input.amount,
      date: input.date,
      note: input.note,
      createdBy: actor.uid,
      createdByName: actor.fullName,
      createdAt: FieldValue.serverTimestamp(),
    });
    t.update(goalRef, {
      savedAmount: FieldValue.increment(input.type === "deposit" ? input.amount : -input.amount),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return g;
  });
  await writeAudit(actor, {
    action: input.type,
    module: "savings",
    description: `${input.type === "deposit" ? "Deposited" : "Withdrew"} ${formatPeso(input.amount)} ${
      input.type === "deposit" ? "into" : "from"
    } "${goal.name}" (${formatDate(input.date)})`,
    targetId: txRef.id,
  });
  return txRef.id;
}

/** Removes a mistaken entry. Refused if undoing a deposit would leave the goal with a negative balance. */
export async function deleteSavingsMove(actor: AuditActor, id: string): Promise<void> {
  const txRef = col().doc(id);
  const result = await adminDb().runTransaction(async (t) => {
    const txSnap = await t.get(txRef);
    if (!txSnap.exists || txSnap.data()!.familyId !== env.familyId) throw new AppError("Savings entry not found.");
    const move = toSavingsTransaction(txSnap.id, txSnap.data()!);
    const goalRef = goals().doc(move.goalId);
    const goalSnap = await t.get(goalRef);
    const delta = move.type === "deposit" ? -move.amount : move.amount;
    const saved = goalSnap.exists ? (goalSnap.data()!.savedAmount as number) : 0;
    if (saved + delta < 0) {
      throw new AppError("Undoing this deposit would leave the goal below ₱0, because some of it was already withdrawn.");
    }
    t.delete(txRef);
    if (goalSnap.exists) t.update(goalRef, { savedAmount: FieldValue.increment(delta), updatedAt: FieldValue.serverTimestamp() });
    return { move, goalName: goalSnap.exists ? (goalSnap.data()!.name as string) : "a removed goal" };
  });
  await writeAudit(actor, {
    action: "delete",
    module: "savings",
    description: `Deleted ${result.move.type} of ${formatPeso(result.move.amount)} (${formatDate(result.move.date)}) on "${result.goalName}"`,
    targetId: id,
  });
}

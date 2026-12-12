"use server";

import { revalidatePath } from "next/cache";
import {
  createGoal,
  deleteGoal,
  deleteSavingsMove,
  recordSavingsMove,
  setGoalStatus,
  updateGoal,
} from "@/lib/data/savings";
import { authorizeAction } from "@/lib/auth/dal";
import { savingsGoalSchema, savingsMoveSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";

// Savings change the family's available balance, so only the administrator manages them.
// Members can see goals and progress (the page is open to every signed-in user).

const refresh = () => {
  revalidatePath("/savings");
  revalidatePath("/dashboard");
};

export async function createGoalAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("savings:manage");
    const parsed = savingsGoalSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await createGoal(user, parsed.data);
    refresh();
    return { ok: true, message: "Goal created." };
  }, formData);
}

export async function updateGoalAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("savings:manage");
    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, message: "Missing goal." };
    const parsed = savingsGoalSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await updateGoal(user, id, parsed.data);
    refresh();
    return { ok: true, message: "Goal updated." };
  }, formData);
}

export async function setGoalStatusAction(id: string, archived: boolean): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("savings:manage");
    await setGoalStatus(user, id, archived ? "archived" : "active");
    refresh();
    return { ok: true, message: archived ? "Goal archived." : "Goal restored." };
  });
}

export async function deleteGoalAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("savings:manage");
    await deleteGoal(user, id);
    refresh();
    return { ok: true, message: "Goal deleted." };
  });
}

export async function recordSavingsMoveAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("savings:manage");
    const parsed = savingsMoveSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await recordSavingsMove(user, parsed.data);
    refresh();
    return { ok: true, message: parsed.data.type === "deposit" ? "Deposit recorded." : "Withdrawal recorded." };
  }, formData);
}

export async function deleteSavingsMoveAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("savings:manage");
    await deleteSavingsMove(user, id);
    refresh();
    return { ok: true, message: "Entry deleted." };
  });
}

"use server";

import { revalidatePath } from "next/cache";
import { createExpense, deleteExpense, updateExpense } from "@/lib/data/expenses";
import { authorizeAction } from "@/lib/auth/dal";
import { expenseSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";

// Members may record/change their OWN expenses; the data layer enforces ownership.

export async function createExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("transactions:manageOwn");
    const parsed = expenseSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await createExpense(user, parsed.data);
    revalidatePath("/expenses");
    return { ok: true, message: "Expense recorded." };
  }, formData);
}

export async function updateExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("transactions:manageOwn");
    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, message: "Missing expense." };
    const parsed = expenseSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await updateExpense(user, id, parsed.data);
    revalidatePath("/expenses");
    return { ok: true, message: "Expense updated." };
  }, formData);
}

export async function deleteExpenseAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("transactions:manageOwn");
    await deleteExpense(user, id);
    revalidatePath("/expenses");
    return { ok: true, message: "Expense deleted." };
  });
}

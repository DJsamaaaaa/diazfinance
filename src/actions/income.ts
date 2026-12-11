"use server";

import { revalidatePath } from "next/cache";
import { createIncome, deleteIncome, updateIncome } from "@/lib/data/income";
import { authorizeAction } from "@/lib/auth/dal";
import { incomeSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";

// Members may record/change their OWN income; the data layer enforces ownership.

export async function createIncomeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("transactions:manageOwn");
    const parsed = incomeSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await createIncome(user, parsed.data);
    revalidatePath("/income");
    return { ok: true, message: "Income recorded." };
  }, formData);
}

export async function updateIncomeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("transactions:manageOwn");
    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, message: "Missing income record." };
    const parsed = incomeSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await updateIncome(user, id, parsed.data);
    revalidatePath("/income");
    return { ok: true, message: "Income updated." };
  }, formData);
}

export async function deleteIncomeAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("transactions:manageOwn");
    await deleteIncome(user, id);
    revalidatePath("/income");
    return { ok: true, message: "Income deleted." };
  });
}

"use server";

import { revalidatePath } from "next/cache";
import { createFamilyMember, updateFamilyMember } from "@/lib/data/family-members";
import { authorizeAction } from "@/lib/auth/dal";
import { familyMemberSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";

export async function createFamilyMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("familyMembers:manage");
    const parsed = familyMemberSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await createFamilyMember(admin, parsed.data);
    revalidatePath("/family-members");
    return { ok: true, message: `${parsed.data.fullName} was added.` };
  }, formData);
}

export async function updateFamilyMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("familyMembers:manage");
    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, message: "Missing family member." };
    const parsed = familyMemberSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await updateFamilyMember(admin, id, parsed.data);
    revalidatePath("/family-members");
    revalidatePath("/users");
    return { ok: true, message: "Family member updated." };
  }, formData);
}

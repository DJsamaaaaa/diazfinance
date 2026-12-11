"use server";

import { revalidatePath } from "next/cache";
import {
  createAccount,
  deleteAccount,
  resetAccountPassword,
  setAccountActive,
  updateAccount,
} from "@/lib/data/accounts";
import { authorizeAction } from "@/lib/auth/dal";
import {
  createAccountSchema,
  resetPasswordSchema,
  updateAccountSchema,
} from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";

// Every action re-authorizes on the server. The acting admin always comes from the
// verified session, never from form data.

export async function createAccountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("users:manage");
    const parsed = createAccountSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);

    const { generatedPassword } = await createAccount(admin, parsed.data);
    revalidatePath("/users");
    revalidatePath("/family-members");
    return {
      ok: true,
      message: `Account created for ${parsed.data.fullName}. They must change their password at first login.`,
      secret: generatedPassword
        ? { label: "Temporary password (shown once)", value: generatedPassword }
        : undefined,
    };
  }, formData);
}

export async function updateAccountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("users:manage");
    const parsed = updateAccountSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);

    await updateAccount(admin, parsed.data);
    revalidatePath("/users");
    revalidatePath("/family-members");
    return { ok: true, message: "Account updated." };
  }, formData);
}

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("users:manage");
    const parsed = resetPasswordSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);

    const { generatedPassword } = await resetAccountPassword(
      admin,
      parsed.data.uid,
      parsed.data.password,
    );
    revalidatePath("/users");
    return {
      ok: true,
      message: "Password reset. The user must choose a new password at next login.",
      secret: generatedPassword
        ? { label: "New temporary password (shown once)", value: generatedPassword }
        : undefined,
    };
  }, formData);
}

export async function setAccountActiveAction(uid: string, active: boolean): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("users:manage");
    if (typeof uid !== "string" || !uid) return { ok: false, message: "Invalid user." };
    await setAccountActive(admin, uid, active === true);
    revalidatePath("/users");
    return { ok: true, message: active ? "Account activated." : "Account deactivated." };
  });
}

export async function deleteAccountAction(uid: string): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("users:manage");
    if (typeof uid !== "string" || !uid) return { ok: false, message: "Invalid user." };
    await deleteAccount(admin, uid);
    revalidatePath("/users");
    revalidatePath("/family-members");
    return { ok: true, message: "Account deleted." };
  });
}

"use server";

import { redirect } from "next/navigation";
import { adminAuth } from "@/lib/firebase/admin";
import { signInWithPassword, sendPasswordResetEmail } from "@/lib/firebase/identity";
import { createSessionCookie, clearSessionCookie } from "@/lib/auth/session";
import { requireUser } from "@/lib/auth/dal";
import { changeOwnPassword, getUser, resolveLoginEmail } from "@/lib/data/accounts";
import { writeAudit } from "@/lib/data/audit";
import { changePasswordSchema, forgotPasswordSchema, loginSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";

const GENERIC_LOGIN_ERROR = "Incorrect username/email or password.";

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const parsed = loginSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    const { identifier, password } = parsed.data;

    // Same response for unknown user and wrong password, so accounts can't be enumerated.
    const email = await resolveLoginEmail(identifier);
    if (!email) return { ok: false, message: GENERIC_LOGIN_ERROR };

    const result = await signInWithPassword(email, password);
    if (!result.ok) {
      if (result.reason === "disabled") {
        return { ok: false, message: "This account has been deactivated. Please contact the administrator." };
      }
      if (result.reason === "throttled") {
        return { ok: false, message: "Too many attempts. Please wait a few minutes and try again." };
      }
      if (result.reason === "error") {
        return { ok: false, message: "Sign-in is temporarily unavailable. Please try again." };
      }
      return { ok: false, message: GENERIC_LOGIN_ERROR };
    }

    // Only accounts the administrator created (and kept active) may sign in.
    const profile = await getUser(result.uid);
    if (!profile || profile.status !== "active") {
      return { ok: false, message: "This account is not active. Please contact the administrator." };
    }

    await createSessionCookie(result.idToken);
    redirect(profile.mustChangePassword ? "/change-password" : "/dashboard");
  }, formData);
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}

export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded(async () => {
    const user = await requireUser({ allowPasswordChange: true });
    const parsed = changePasswordSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);

    const { idToken } = await changeOwnPassword(user, parsed.data.currentPassword, parsed.data.newPassword);
    await createSessionCookie(idToken);
    redirect("/dashboard");
  }, formData);
}

export async function forgotPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded(async () => {
    const parsed = forgotPasswordSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);

    // Only emails belonging to an administrator-created account get a reset link, and the
    // response is identical either way so it can't be used to discover accounts.
    try {
      const authUser = await adminAuth().getUserByEmail(parsed.data.email);
      const profile = await getUser(authUser.uid);
      if (profile && profile.status === "active") {
        await sendPasswordResetEmail(parsed.data.email);
        await writeAudit(
          { uid: profile.uid, fullName: profile.fullName },
          { action: "request-password-reset", module: "auth", description: "Requested a password reset email", targetId: profile.uid },
        );
      }
    } catch {
      // Unknown email — fall through to the same message.
    }
    return {
      ok: true,
      message: "If that email belongs to an active account, a password reset link has been sent.",
    };
  }, formData);
}

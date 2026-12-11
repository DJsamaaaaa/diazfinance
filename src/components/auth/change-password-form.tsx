"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { changePasswordAction } from "@/actions/auth";
import { initialState } from "@/actions/types";
import { PasswordField } from "@/components/common/password-field";
import { SubmitButton } from "@/components/common/submit-button";

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, initialState);

  useEffect(() => {
    if (state.message && !state.ok) toast.error(state.message);
  }, [state]);

  return (
    <form action={action} className="grid gap-4" noValidate>
      <PasswordField
        label="Current password"
        name="currentPassword"
        autoComplete="current-password"
        required
        errors={state.fieldErrors}
      />
      <PasswordField
        label="New password"
        name="newPassword"
        autoComplete="new-password"
        required
        hint="At least 10 characters, with a letter and a number."
        errors={state.fieldErrors}
      />
      <PasswordField
        label="Confirm new password"
        name="confirmPassword"
        autoComplete="new-password"
        required
        errors={state.fieldErrors}
      />
      <SubmitButton pendingLabel="Updating…">Update password</SubmitButton>
    </form>
  );
}

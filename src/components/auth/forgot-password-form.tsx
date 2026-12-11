"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotPasswordAction } from "@/actions/auth";
import { initialState } from "@/actions/types";
import { Mail } from "lucide-react";
import { FormField } from "@/components/common/form-field";
import { SubmitButton } from "@/components/common/submit-button";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, initialState);
  return (
    <form key={state.values ? JSON.stringify(state.values) : "initial"} action={action} className="grid gap-4" noValidate>
      {state.message ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={
            state.ok
              ? "rounded-lg border border-positive/30 bg-positive/10 px-3 py-2 text-sm text-positive"
              : "rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative"
          }
        >
          {state.message}
        </p>
      ) : null}
      <FormField
        label="Account email"
        name="email"
        icon={Mail}
        defaultValue={state.values?.email}
        type="email"
        autoComplete="email"
        required
        errors={state.fieldErrors}
      />
      <SubmitButton pendingLabel="Sending…" className="w-full">
        Send reset link
      </SubmitButton>
      <Link
        href="/login"
        className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        Back to sign in
      </Link>
    </form>
  );
}

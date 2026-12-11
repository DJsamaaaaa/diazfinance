"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/actions/auth";
import { initialState } from "@/actions/types";
import { ArrowRight, UserRound } from "lucide-react";
import { FormField } from "@/components/common/form-field";
import { PasswordField } from "@/components/common/password-field";
import { SubmitButton } from "@/components/common/submit-button";

export function LoginForm() {
  const [state, action] = useActionState(loginAction, initialState);
  return (
    <form key={state.values ? JSON.stringify(state.values) : "initial"} action={action} className="grid gap-4" noValidate>
      {state.message && !state.ok ? (
        <p role="alert" className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
          {state.message}
        </p>
      ) : null}
      <FormField
        label="Username or email"
        name="identifier"
        icon={UserRound}
        defaultValue={state.values?.identifier}
        autoComplete="username"
        autoCapitalize="none"
        required
        errors={state.fieldErrors}
      />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="current-password"
        required
        errors={state.fieldErrors}
      />
      <SubmitButton pendingLabel="Signing in…" className="mt-1 w-full">
        Sign in
        <ArrowRight aria-hidden />
      </SubmitButton>
      <Link
        href="/forgot-password"
        className="text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        Forgot your password?
      </Link>
    </form>
  );
}

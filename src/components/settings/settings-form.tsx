"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { updateSettingsAction } from "@/actions/settings";
import { initialState } from "@/actions/types";
import { FormField } from "@/components/common/form-field";
import { PesoIcon } from "@/components/common/peso-icon";
import { SubmitButton } from "@/components/common/submit-button";
import { centavosToInput } from "@/lib/money";
import type { FinancialSettings } from "@/types/models";

export function SettingsForm({ settings, today }: { settings: FinancialSettings; today: string }) {
  const [state, action] = useActionState(updateSettingsAction, initialState);
  const v = (name: string, fallback: string) => state.values?.[name] ?? fallback;

  useEffect(() => {
    if (state.ok) toast.success(state.message ?? "Saved.");
  }, [state]);

  return (
    <form action={action} className="grid max-w-xl gap-6" noValidate>
      {state.message && !state.ok ? (
        <p role="alert" className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
          {state.message}
        </p>
      ) : null}

      <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">Workspace</h2>
          <p className="text-sm text-muted-foreground">The family name shown in the sidebar.</p>
        </div>
        <FormField
          label="Workspace name"
          name="workspaceName"
          autoComplete="off"
          defaultValue={v("workspaceName", settings.workspaceName)}
          required
          errors={state.fieldErrors}
        />
      </section>

      <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">Opening balance</h2>
          <p className="text-sm text-muted-foreground">
            The money the family already had when you started using this app. Every balance and report starts from it.
          </p>
        </div>
        <FormField
          label="Opening balance"
          name="openingBalance"
          icon={PesoIcon}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          defaultValue={v("openingBalance", centavosToInput(settings.openingBalance))}
          required
          errors={state.fieldErrors}
        />
        <FormField
          label="Counting starts on"
          name="openingBalanceDate"
          type="date"
          max={today}
          defaultValue={v("openingBalanceDate", settings.openingBalanceDate ?? "")}
          hint="Optional. Income, expenses, payments and savings dated before this day are left out of the balance. Leave empty to count everything."
          errors={state.fieldErrors}
        />
      </section>

      <div>
        <SubmitButton>Save settings</SubmitButton>
      </div>
    </form>
  );
}

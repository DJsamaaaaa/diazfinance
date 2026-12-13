"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { recordPaymentAction } from "@/actions/bills";
import { initialState } from "@/actions/types";
import { FormField, SelectField } from "@/components/common/form-field";
import { PesoIcon } from "@/components/common/peso-icon";
import { SubmitButton } from "@/components/common/submit-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { outstanding } from "@/lib/finance/calc";
import { PAYMENT_METHODS } from "@/lib/finance/categories";
import { formatDate } from "@/lib/finance/dates";
import { centavosToInput, formatPeso } from "@/lib/money";
import type { BillInstanceRecord } from "@/types/models";

export function PaymentDialog({
  instance,
  today,
  needsApproval = false,
  onClose,
}: {
  instance: BillInstanceRecord;
  today: string;
  /** A member's payment counts only after the administrator approves it. */
  needsApproval?: boolean;
  onClose: () => void;
}) {
  const [state, action] = useActionState(recordPaymentAction, initialState);
  const v = (name: string, fallback?: string) => state.values?.[name] ?? fallback;
  const owed = outstanding(instance);

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Payment recorded.");
      onClose();
    }
  }, [state, onClose]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pay {instance.name}</DialogTitle>
          <DialogDescription>
            Due {formatDate(instance.dueDate)} · {formatPeso(owed)} still owed
            {instance.paidAmount > 0 ? ` (${formatPeso(instance.paidAmount)} already paid)` : ""}. Pay in full or
            part.{needsApproval ? " It counts once the administrator approves it." : ""}
          </DialogDescription>
        </DialogHeader>
        <form
          key={state.values ? JSON.stringify(state.values) : "initial"}
          action={action}
          className="grid gap-4"
          noValidate
        >
          {state.message && !state.ok ? (
            <p role="alert" className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
              {state.message}
            </p>
          ) : null}
          <input type="hidden" name="instanceId" value={instance.id} />
          <FormField
            label="Amount paid"
            name="amount"
            icon={PesoIcon}
            inputMode="decimal"
            autoComplete="off"
            defaultValue={v("amount", centavosToInput(owed))}
            required
            errors={state.fieldErrors}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Payment date"
              name="paymentDate"
              type="date"
              max={today}
              defaultValue={v("paymentDate", today)}
              required
              errors={state.fieldErrors}
            />
            <SelectField label="Method" name="method" defaultValue={v("method", "cash")} errors={state.fieldErrors}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </SelectField>
          </div>
          <FormField
            label="Reference number"
            name="referenceNumber"
            placeholder="Optional"
            defaultValue={v("referenceNumber")}
            errors={state.fieldErrors}
          />
          <FormField label="Notes" name="notes" placeholder="Optional" defaultValue={v("notes")} errors={state.fieldErrors} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Sending…">{needsApproval ? "Send for approval" : "Record payment"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

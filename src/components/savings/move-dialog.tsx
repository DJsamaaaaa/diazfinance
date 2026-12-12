"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { recordSavingsMoveAction } from "@/actions/savings";
import { initialState } from "@/actions/types";
import { FormField } from "@/components/common/form-field";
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
import { formatPeso } from "@/lib/money";
import type { SavingsGoalRecord, SavingsMoveType } from "@/types/models";

export function MoveDialog({
  goal,
  type,
  today,
  onClose,
}: {
  goal: SavingsGoalRecord;
  type: SavingsMoveType;
  today: string;
  onClose: () => void;
}) {
  const deposit = type === "deposit";
  const [state, action] = useActionState(recordSavingsMoveAction, initialState);
  const v = (name: string, fallback?: string) => state.values?.[name] ?? fallback;

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Saved.");
      onClose();
    }
  }, [state, onClose]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{deposit ? "Add money" : "Withdraw money"}</DialogTitle>
          <DialogDescription>
            {deposit
              ? `Set money aside for "${goal.name}". It leaves the available balance.`
              : `Take money out of "${goal.name}" (${formatPeso(goal.savedAmount)} saved). It goes back to the available balance.`}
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
          <input type="hidden" name="goalId" value={goal.id} />
          <input type="hidden" name="type" value={type} />
          <FormField
            label="Amount"
            name="amount"
            icon={PesoIcon}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            defaultValue={v("amount")}
            required
            errors={state.fieldErrors}
          />
          <FormField
            label="Date"
            name="date"
            type="date"
            max={today}
            defaultValue={v("date", today)}
            required
            errors={state.fieldErrors}
          />
          <FormField
            label="Note"
            name="note"
            placeholder="Optional"
            defaultValue={v("note")}
            errors={state.fieldErrors}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton>{deposit ? "Add money" : "Withdraw"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { createGoalAction, updateGoalAction } from "@/actions/savings";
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
import { centavosToInput } from "@/lib/money";
import type { SavingsGoalRecord } from "@/types/models";

export function GoalDialog({ goal, onClose }: { goal?: SavingsGoalRecord; onClose: () => void }) {
  const editing = Boolean(goal);
  const [state, action] = useActionState(editing ? updateGoalAction : createGoalAction, initialState);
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
          <DialogTitle>{editing ? "Edit savings goal" : "New savings goal"}</DialogTitle>
          <DialogDescription>
            Set a target, then add money to it over time. Saved money leaves the available balance but is not an expense.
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
          {goal ? <input type="hidden" name="id" value={goal.id} /> : null}
          <FormField
            label="Goal name"
            name="name"
            placeholder="e.g. Emergency fund"
            autoComplete="off"
            defaultValue={v("name", goal?.name)}
            required
            errors={state.fieldErrors}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Target amount"
              name="targetAmount"
              icon={PesoIcon}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              defaultValue={v("targetAmount", goal ? centavosToInput(goal.targetAmount) : undefined)}
              required
              errors={state.fieldErrors}
            />
            <FormField
              label="Target date"
              name="targetDate"
              type="date"
              defaultValue={v("targetDate", goal?.targetDate ?? "")}
              hint="Optional"
              errors={state.fieldErrors}
            />
          </div>
          <FormField
            label="Notes"
            name="notes"
            placeholder="Optional"
            defaultValue={v("notes", goal?.notes)}
            errors={state.fieldErrors}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton>{editing ? "Save changes" : "Create goal"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

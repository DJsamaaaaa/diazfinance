"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { createIncomeAction, updateIncomeAction } from "@/actions/income";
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
import { INCOME_CATEGORIES } from "@/lib/finance/categories";
import { centavosToInput } from "@/lib/money";
import type { IncomeRecord } from "@/types/models";

export function IncomeDialog({
  record,
  members,
  today,
  defaultMemberId,
  onClose,
}: {
  record?: IncomeRecord;
  /** Who this user may record income for (everyone for admins, only themselves for members). */
  members: { id: string; name: string }[];
  today: string;
  defaultMemberId: string;
  onClose: () => void;
}) {
  const editing = Boolean(record);
  const [state, action] = useActionState(editing ? updateIncomeAction : createIncomeAction, initialState);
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
          <DialogTitle>{editing ? "Edit income" : "Record income"}</DialogTitle>
          <DialogDescription>Money actually received. Use the date it came in.</DialogDescription>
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
          {record ? <input type="hidden" name="id" value={record.id} /> : null}
          <FormField
            label="Amount"
            name="amount"
            icon={PesoIcon}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            defaultValue={v("amount", record ? centavosToInput(record.amount) : undefined)}
            required
            errors={state.fieldErrors}
          />
          <SelectField
            label="Received by"
            name="familyMemberId"
            defaultValue={v("familyMemberId", record?.familyMemberId ?? defaultMemberId)}
            errors={state.fieldErrors}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </SelectField>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Category" name="category" defaultValue={v("category", record?.category ?? "salary")} errors={state.fieldErrors}>
              {INCOME_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </SelectField>
            <FormField
              label="Date received"
              name="date"
              type="date"
              max={today}
              defaultValue={v("date", record?.date ?? today)}
              required
              errors={state.fieldErrors}
            />
          </div>
          <FormField
            label="Description"
            name="description"
            placeholder="Optional, e.g. December salary"
            defaultValue={v("description", record?.description)}
            errors={state.fieldErrors}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton>{editing ? "Save changes" : "Record income"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

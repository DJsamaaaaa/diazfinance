"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { createBillAction, updateBillAction } from "@/actions/bills";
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
import { BILL_CATEGORIES } from "@/lib/finance/categories";
import { centavosToInput } from "@/lib/money";
import type { BillRecord } from "@/types/models";

export function BillDialog({
  bill,
  members,
  today,
  needsApproval = false,
  onClose,
}: {
  bill?: BillRecord;
  members: { id: string; name: string }[];
  today: string;
  /** A member's new bill waits for the administrator before it counts. */
  needsApproval?: boolean;
  onClose: () => void;
}) {
  const editing = Boolean(bill);
  const [state, action] = useActionState(editing ? updateBillAction : createBillAction, initialState);
  const v = (name: string, fallback?: string) => state.values?.[name] ?? fallback;
  const [recurrence, setRecurrence] = useState<string>(bill?.recurrence ?? "monthly");

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Saved.");
      onClose();
    }
  }, [state, onClose]);

  const monthly = recurrence === "monthly";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit bill" : "Add bill"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Changes apply to this and future months. Months already part-paid keep what was owed."
              : "Monthly bills create a new line each month. One-time bills are due once."}
            {needsApproval ? " The administrator has to approve it before it appears in the bills list." : ""}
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
          {bill ? <input type="hidden" name="id" value={bill.id} /> : null}
          <FormField
            label="Bill name"
            name="name"
            placeholder="e.g. Meralco"
            defaultValue={v("name", bill?.name)}
            required
            errors={state.fieldErrors}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Category" name="category" defaultValue={v("category", bill?.category ?? "electricity")} errors={state.fieldErrors}>
              {BILL_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </SelectField>
            <FormField
              label="Expected amount"
              name="expectedAmount"
              icon={PesoIcon}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              defaultValue={v("expectedAmount", bill ? centavosToInput(bill.expectedAmount) : undefined)}
              required
              errors={state.fieldErrors}
            />
          </div>

          {editing ? (
            monthly ? (
              <FormField
                label="Due day of the month"
                name="dueDay"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                defaultValue={v("dueDay", String(bill?.dueDay ?? 1))}
                hint="Days past a short month's end (like 31 in February) fall on its last day."
                required
                errors={state.fieldErrors}
              />
            ) : (
              <FormField label="Due date" name="dueDate" type="date" defaultValue={v("dueDate", bill?.dueDate ?? today)} required errors={state.fieldErrors} />
            )
          ) : (
            <>
              <SelectField
                label="Repeats"
                name="recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value)}
                errors={state.fieldErrors}
              >
                <option value="monthly">Every month</option>
                <option value="once">One time only</option>
              </SelectField>
              <FormField
                label={monthly ? "First due date" : "Due date"}
                name="dueDate"
                type="date"
                defaultValue={v("dueDate", today)}
                hint={monthly ? "Its day of the month becomes the due day for every month." : undefined}
                required
                errors={state.fieldErrors}
              />
            </>
          )}

          <SelectField
            label="Responsible member"
            name="assignedMemberId"
            defaultValue={v("assignedMemberId", bill?.assignedMemberId ?? "")}
            errors={state.fieldErrors}
          >
            <option value="">Anyone</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </SelectField>
          <FormField
            label="Notes"
            name="description"
            placeholder="Optional, e.g. account number"
            defaultValue={v("description", bill?.description)}
            errors={state.fieldErrors}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton>{editing ? "Save changes" : needsApproval ? "Send for approval" : "Add bill"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

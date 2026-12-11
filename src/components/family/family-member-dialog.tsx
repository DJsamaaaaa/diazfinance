"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { createFamilyMemberAction, updateFamilyMemberAction } from "@/actions/family-members";
import { initialState } from "@/actions/types";
import { FormField, SelectField } from "@/components/common/form-field";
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
import type { FamilyMemberRecord } from "@/types/models";

export function FamilyMemberDialog({
  member,
  onClose,
}: {
  member?: FamilyMemberRecord;
  onClose: () => void;
}) {
  const editing = Boolean(member);
  const [state, action] = useActionState(
    editing ? updateFamilyMemberAction : createFamilyMemberAction,
    initialState,
  );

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
          <DialogTitle>{editing ? "Edit family member" : "Add family member"}</DialogTitle>
          <DialogDescription>
            A profile represents a person in the household. A login account can be linked to it from
            User Management.
          </DialogDescription>
        </DialogHeader>
        <form key={state.values ? JSON.stringify(state.values) : "initial"} action={action} className="grid gap-4" noValidate>
          {state.message && !state.ok ? (
            <p role="alert" className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
              {state.message}
            </p>
          ) : null}
          {member ? <input type="hidden" name="id" value={member.id} /> : null}
          <FormField label="Full name" name="fullName" defaultValue={v("fullName", member?.fullName)} required errors={state.fieldErrors} />
          <FormField
            label="Relationship"
            name="relationship"
            defaultValue={v("relationship", member?.relationship)}
            placeholder="e.g. Father, Mother, Daughter"
            required
            errors={state.fieldErrors}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Phone" name="phone" type="tel" defaultValue={v("phone", member?.phone)} errors={state.fieldErrors} />
            <FormField label="Email" name="email" type="email" defaultValue={v("email", member?.email)} errors={state.fieldErrors} />
          </div>
          <SelectField label="Status" name="status" defaultValue={v("status", member?.status ?? "active")} errors={state.fieldErrors}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </SelectField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton>{editing ? "Save changes" : "Add member"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

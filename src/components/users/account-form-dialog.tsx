"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { createAccountAction, updateAccountAction } from "@/actions/users";
import { initialState } from "@/actions/types";
import { FormField, SelectField } from "@/components/common/form-field";
import { SecretNotice } from "@/components/common/secret-notice";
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
import type { FamilyMemberRecord, UserRecord } from "@/types/models";

export function AccountFormDialog({
  user,
  members,
  onClose,
}: {
  /** Present when editing; absent when creating. */
  user?: UserRecord;
  /** Family member profiles that can be linked (unlinked, plus this user's own). */
  members: FamilyMemberRecord[];
  onClose: () => void;
}) {
  const editing = Boolean(user);
  const [state, action] = useActionState(
    editing ? updateAccountAction : createAccountAction,
    initialState,
  );
  const showSecret = state.ok && state.secret;
  const v = (name: string, fallback?: string) => state.values?.[name] ?? fallback;

  useEffect(() => {
    if (state.ok && !state.secret) {
      toast.success(state.message ?? "Saved.");
      onClose();
    }
  }, [state, onClose]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit account" : "Create account"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update this person's details. Username cannot be changed."
              : "The family member will sign in with these credentials and must choose a new password at first login."}
          </DialogDescription>
        </DialogHeader>

        {showSecret ? (
          <div className="grid gap-4">
            <p className="text-sm text-positive">{state.message}</p>
            <SecretNotice label={state.secret!.label} value={state.secret!.value} />
            <DialogFooter>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form key={state.values ? JSON.stringify(state.values) : "initial"} action={action} className="grid gap-4" noValidate>
            {state.message && !state.ok ? (
              <p role="alert" className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
                {state.message}
              </p>
            ) : null}
            {user ? <input type="hidden" name="uid" value={user.uid} /> : null}
            <FormField
              label="Full name"
              name="fullName"
              defaultValue={v("fullName", user?.fullName)}
              required
              errors={state.fieldErrors}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Username"
                name="username"
                defaultValue={v("username", user?.username)}
                disabled={editing}
                autoCapitalize="none"
                required={!editing}
                errors={state.fieldErrors}
              />
              <FormField
                label="Email"
                name="email"
                type="email"
                defaultValue={v("email", user?.email)}
                required
                errors={state.fieldErrors}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Role" name="role" defaultValue={v("role", user?.role ?? "member")} errors={state.fieldErrors}>
                <option value="member">Family Member</option>
                <option value="admin">Administrator</option>
              </SelectField>
              <SelectField
                label="Family member profile"
                name="familyMemberId"
                defaultValue={v("familyMemberId", user?.familyMemberId ?? "")}
                errors={state.fieldErrors}
              >
                <option value="">Not linked</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.relationship})
                  </option>
                ))}
              </SelectField>
            </div>
            {!editing ? (
              <>
                <FormField
                  label="Temporary password"
                  name="password"
                  type="text"
                  autoComplete="off"
                  placeholder="Leave blank to generate one"
                  hint="At least 10 characters with a letter and a number."
                  errors={state.fieldErrors}
                />
                <SelectField label="Account status" name="status" defaultValue={v("status", "active")} errors={state.fieldErrors}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive (cannot sign in)</option>
                </SelectField>
              </>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <SubmitButton pendingLabel={editing ? "Saving…" : "Creating…"}>
                {editing ? "Save changes" : "Create account"}
              </SubmitButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

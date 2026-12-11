"use client";

import { useActionState } from "react";
import { resetPasswordAction } from "@/actions/users";
import { initialState } from "@/actions/types";
import { FormField } from "@/components/common/form-field";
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
import type { UserRecord } from "@/types/models";

export function ResetPasswordDialog({ user, onClose }: { user: UserRecord; onClose: () => void }) {
  const [state, action] = useActionState(resetPasswordAction, initialState);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset password</DialogTitle>
          <DialogDescription>
            Sets a temporary password for {user.fullName}. They will be signed out everywhere and must
            choose a new password at next login.
          </DialogDescription>
        </DialogHeader>
        {state.ok ? (
          <div className="grid gap-4">
            <p className="text-sm text-positive">{state.message}</p>
            {state.secret ? <SecretNotice label={state.secret.label} value={state.secret.value} /> : null}
            <DialogFooter>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form action={action} className="grid gap-4" noValidate>
            {state.message ? (
              <p role="alert" className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
                {state.message}
              </p>
            ) : null}
            <input type="hidden" name="uid" value={user.uid} />
            <FormField
              label="Temporary password"
              name="password"
              type="text"
              autoComplete="off"
              placeholder="Leave blank to generate one"
              hint="At least 10 characters with a letter and a number."
              errors={state.fieldErrors}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <SubmitButton pendingLabel="Resetting…">Reset password</SubmitButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { createRequestAction } from "@/actions/requests";
import { initialState } from "@/actions/types";
import { FormField, SelectField } from "@/components/common/form-field";
import { PesoIcon } from "@/components/common/peso-icon";
import { SubmitButton } from "@/components/common/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { FamilyMemberRecord, RequestKind } from "@/types/models";

const KINDS: { value: RequestKind; title: string; text: string }[] = [
  { value: "need", title: "Important need", text: "No repayment. For something you really need." },
  { value: "loan", title: "Needs repayment", text: "You will pay it back. They choose the date." },
];

/** Sending a request for money to another family member. The kind is chosen here and cannot be changed later. */
export function RequestDialog({ members, onClose }: { members: FamilyMemberRecord[]; onClose: () => void }) {
  const [state, action] = useActionState(createRequestAction, initialState);
  const v = (name: string, fallback?: string) => state.values?.[name] ?? fallback;
  const [kind, setKind] = useState<RequestKind>((v("kind") as RequestKind) ?? "loan");

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Sent.");
      onClose();
    }
  }, [state, onClose]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ask for money</DialogTitle>
          <DialogDescription>Send a request to another family member. They can accept or deny it.</DialogDescription>
        </DialogHeader>
        <form key={state.values ? JSON.stringify(state.values) : "initial"} action={action} className="grid gap-4" noValidate>
          {state.message && !state.ok ? (
            <p role="alert" className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
              {state.message}
            </p>
          ) : null}
          <SelectField label="Ask who?" name="receiverMemberId" defaultValue={v("receiverMemberId", "")} errors={state.fieldErrors} required>
            <option value="" disabled>
              Choose a family member
            </option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName}
              </option>
            ))}
          </SelectField>
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-sm font-medium">What kind of request?</legend>
            {KINDS.map((k) => (
              <label
                key={k.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                  kind === k.value ? "border-primary bg-primary/10" : "hover:bg-muted/50",
                )}
              >
                <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="mt-1 accent-[var(--primary)]" />
                <span>
                  <span className="block font-medium">{k.title}</span>
                  <span className="block text-sm text-muted-foreground">{k.text}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <FormField label="Amount" name="amount" icon={PesoIcon} inputMode="decimal" autoComplete="off" placeholder="0.00" defaultValue={v("amount")} required errors={state.fieldErrors} />
          <FormField label="Reason" name="reason" placeholder="What is it for?" defaultValue={v("reason")} required errors={state.fieldErrors} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Sending…">Send request</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

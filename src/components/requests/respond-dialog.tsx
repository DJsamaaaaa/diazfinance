"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { respondRequestAction } from "@/actions/requests";
import { initialState } from "@/actions/types";
import { FormField } from "@/components/common/form-field";
import { SubmitButton } from "@/components/common/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPeso } from "@/lib/money";
import type { MemberRequestRecord } from "@/types/models";

/** The person who was asked answers. Accepting a loan means choosing the repayment date. */
export function RespondDialog({
  request,
  decision,
  today,
  onClose,
}: {
  request: MemberRequestRecord;
  decision: "accept" | "deny";
  today: string;
  onClose: () => void;
}) {
  const accept = decision === "accept";
  const loan = request.kind === "loan";
  const [state, action] = useActionState(respondRequestAction, initialState);
  const v = (name: string, fallback?: string) => state.values?.[name] ?? fallback;

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Done.");
      onClose();
    }
  }, [state, onClose]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{accept ? "Accept this request" : "Deny this request"}</DialogTitle>
          <DialogDescription>
            {request.requesterName} asks for {formatPeso(request.amount)}.{" "}
            {loan ? "They will pay it back." : "It is an important need: nothing to pay back."}
            {request.reason ? ` Reason: ${request.reason}` : ""}
          </DialogDescription>
        </DialogHeader>
        <form key={state.values ? JSON.stringify(state.values) : "initial"} action={action} className="grid gap-4" noValidate>
          {state.message && !state.ok ? (
            <p role="alert" className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2 text-sm text-negative">
              {state.message}
            </p>
          ) : null}
          <input type="hidden" name="id" value={request.id} />
          <input type="hidden" name="decision" value={decision} />
          {accept && loan ? (
            <FormField
              label="Pay back by"
              name="repaymentDate"
              type="date"
              min={today}
              defaultValue={v("repaymentDate")}
              hint={`${request.requesterName} will see this date. They can pay back in parts.`}
              required
              errors={state.fieldErrors}
            />
          ) : null}
          <FormField
            label={accept ? "Note (optional)" : "Reason (optional)"}
            name="note"
            placeholder={accept ? "Anything to add" : "Why not?"}
            defaultValue={v("note")}
            errors={state.fieldErrors}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Back
            </Button>
            <SubmitButton variant={accept ? "default" : "destructive"} pendingLabel="Saving…">
              {accept ? "Accept" : "Deny"}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

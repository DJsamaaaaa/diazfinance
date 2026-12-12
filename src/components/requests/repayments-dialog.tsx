"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { getRepaymentsAction, voidRepaymentAction } from "@/actions/requests";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { MemberRepaymentRecord, MemberRequestRecord } from "@/types/models";

export function RepaymentsDialog({ request, canVoid, onClose }: { request: MemberRequestRecord; canVoid: boolean; onClose: () => void }) {
  const [rows, setRows] = useState<MemberRepaymentRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    getRepaymentsAction(request.id).then((r) => {
      if (!live) return;
      if (r.ok) setRows(r.repayments);
      else setError(r.message);
    });
    return () => {
      live = false;
    };
  }, [request.id, request.repaidAmount]);

  function voidIt(id: string) {
    startTransition(async () => {
      const result = await voidRepaymentAction(id);
      if (result.ok) toast.success(result.message ?? "Voided.");
      else toast.error(result.message ?? "Could not void.");
      setConfirming(null);
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Repayments</DialogTitle>
          <DialogDescription>
            {request.requesterName} to {request.receiverName}: {formatPeso(request.repaidAmount)} paid back of {formatPeso(request.amount)}.
          </DialogDescription>
        </DialogHeader>
        {error ? <p role="alert" className="text-sm text-negative">{error}</p> : null}
        {rows === null && !error ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
        {rows?.length === 0 ? <p className="text-sm text-muted-foreground">Nothing paid back yet.</p> : null}
        <ul className="grid gap-2">
          {rows?.map((p) => (
            <li key={p.id} className={cn("rounded-lg border p-3", p.voided && "opacity-60")}>
              <div className="flex items-baseline justify-between gap-2">
                <p className={cn("font-semibold tabular-nums", p.voided && "line-through")}>{formatPeso(p.amount)}</p>
                <p className="text-xs text-muted-foreground">{formatDate(p.date)}</p>
              </div>
              <p className="text-xs text-muted-foreground">
                Recorded by {p.recordedByName || "Unknown"}
                {p.voided ? " · voided" : ""}
              </p>
              {p.note ? <p className="mt-0.5 text-sm text-muted-foreground">{p.note}</p> : null}
              {canVoid && !p.voided ? (
                <div className="mt-1.5">
                  {confirming === p.id ? (
                    <span className="flex items-center gap-2">
                      <Button size="sm" variant="destructive" disabled={pending} onClick={() => voidIt(p.id)}>
                        {pending ? "Voiding…" : "Confirm void"}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(null)}>
                        Keep
                      </Button>
                    </span>
                  ) : (
                    <Button size="sm" variant="ghost" className="-ml-2 text-muted-foreground" onClick={() => setConfirming(p.id)}>
                      Void this repayment
                    </Button>
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

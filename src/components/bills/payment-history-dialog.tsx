"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { getPaymentHistoryAction, voidPaymentAction } from "@/actions/bills";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PAYMENT_METHODS, labelOf } from "@/lib/finance/categories";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { BillInstanceRecord, BillPaymentRecord } from "@/types/models";

export function PaymentHistoryDialog({
  instance,
  canVoid,
  onClose,
}: {
  instance: BillInstanceRecord;
  canVoid: boolean;
  onClose: () => void;
}) {
  const [payments, setPayments] = useState<BillPaymentRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    getPaymentHistoryAction(instance.id).then((r) => {
      if (!live) return;
      if (r.ok) setPayments(r.payments);
      else setError(r.message);
    });
    return () => {
      live = false;
    };
  }, [instance.id, reload]);

  function voidIt(id: string) {
    startTransition(async () => {
      const r = await voidPaymentAction(id);
      if (r.ok) toast.success(r.message ?? "Payment voided.");
      else toast.error(r.message ?? "Could not void the payment.");
      setConfirming(null);
      setReload((n) => n + 1);
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{instance.name} payments</DialogTitle>
          <DialogDescription>
            Due {formatDate(instance.dueDate)} · {formatPeso(instance.paidAmount)} of{" "}
            {formatPeso(instance.expectedAmount)} paid
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p role="alert" className="text-sm text-negative">
            {error}
          </p>
        ) : payments === null ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : payments.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No payments recorded yet.</p>
        ) : (
          <ul className="grid max-h-[50dvh] gap-2 overflow-y-auto">
            {payments.map((p) => (
              <li key={p.id} className="rounded-lg border bg-background/40 p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className={cn("font-semibold tabular-nums", p.voided && "text-muted-foreground line-through")}>
                    {formatPeso(p.amount)}
                  </p>
                  <p className="text-sm text-muted-foreground">{formatDate(p.paymentDate)}</p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {labelOf(PAYMENT_METHODS, p.method)}
                  {p.referenceNumber ? ` · Ref ${p.referenceNumber}` : ""} · by {p.recordedByName || "—"}
                </p>
                {p.notes ? <p className="mt-1 text-sm text-muted-foreground">{p.notes}</p> : null}
                <div className="mt-1.5 flex items-center justify-between">
                  {p.voided ? (
                    <span className="text-xs font-medium text-muted-foreground">Voided</span>
                  ) : canVoid ? (
                    confirming === p.id ? (
                      <span className="flex items-center gap-2">
                        <Button size="sm" variant="destructive" disabled={pending} onClick={() => voidIt(p.id)}>
                          {pending ? "Voiding…" : "Confirm void"}
                        </Button>
                        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(null)}>
                          Keep
                        </Button>
                      </span>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setConfirming(p.id)}>
                        Void payment
                      </Button>
                    )
                  ) : (
                    <span />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

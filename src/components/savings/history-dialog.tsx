"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { deleteSavingsMoveAction } from "@/actions/savings";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { SavingsGoalRecord, SavingsTransactionRecord } from "@/types/models";

export function HistoryDialog({
  goal,
  transactions,
  canManage,
  onClose,
}: {
  goal: SavingsGoalRecord;
  transactions: SavingsTransactionRecord[];
  canManage: boolean;
  onClose: () => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove(id: string) {
    startTransition(async () => {
      const result = await deleteSavingsMoveAction(id);
      if (result.ok) toast.success(result.message ?? "Deleted.");
      else toast.error(result.message ?? "Could not delete.");
      setConfirming(null);
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{goal.name}: history</DialogTitle>
          <DialogDescription>
            {transactions.length === 0
              ? "No deposits or withdrawals yet."
              : `${transactions.length} ${transactions.length === 1 ? "entry" : "entries"}, newest first. ${formatPeso(goal.savedAmount)} saved.`}
          </DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {transactions.map((t) => {
            const deposit = t.type === "deposit";
            return (
              <li key={t.id} className="flex items-start gap-3 rounded-lg border p-3">
                <span
                  className={cn(
                    "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full",
                    deposit ? "bg-positive/10 text-positive" : "bg-negative/10 text-negative",
                  )}
                >
                  {deposit ? <ArrowDownLeft className="size-4" aria-hidden /> : <ArrowUpRight className="size-4" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-medium">{deposit ? "Deposit" : "Withdrawal"}</p>
                    <p className={cn("font-semibold tabular-nums", deposit ? "text-positive" : "text-negative")}>
                      {deposit ? "+" : "−"}
                      {formatPeso(t.amount)}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(t.date)} · {t.createdByName || "Unknown"}
                  </p>
                  {t.note ? <p className="mt-0.5 text-sm text-muted-foreground">{t.note}</p> : null}
                  {canManage ? (
                    <div className="mt-1.5">
                      {confirming === t.id ? (
                        <span className="flex items-center gap-2">
                          <Button size="sm" variant="destructive" disabled={pending} onClick={() => remove(t.id)}>
                            {pending ? "Deleting…" : "Confirm delete"}
                          </Button>
                          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(null)}>
                            Keep
                          </Button>
                        </span>
                      ) : (
                        <Button size="sm" variant="ghost" className="-ml-2 text-muted-foreground" onClick={() => setConfirming(t.id)}>
                          Delete entry
                        </Button>
                      )}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

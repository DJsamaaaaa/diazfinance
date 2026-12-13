"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  approveBillRequestAction,
  approvePaymentRequestAction,
  cancelBillRequestAction,
  cancelPaymentRequestAction,
  rejectBillRequestAction,
  rejectPaymentRequestAction,
} from "@/actions/bills";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BILL_CATEGORIES, labelOf, PAYMENT_METHODS } from "@/lib/finance/categories";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { BillRequestRecord, BillRequestStatus, PaymentRequestRecord } from "@/types/models";

type Item = {
  id: string;
  title: string;
  detail: string;
  note: string;
  reason: string;
  amount: number;
  status: BillRequestStatus;
  createdAt: string;
  approve: (id: string) => ReturnType<typeof approveBillRequestAction>;
  reject: (id: string, note: string) => ReturnType<typeof approveBillRequestAction>;
  withdraw: (id: string) => ReturnType<typeof approveBillRequestAction>;
};

function toItems(bills: BillRequestRecord[], payments: PaymentRequestRecord[], canManage: boolean): Item[] {
  const by = (name: string) => (canManage ? ` · by ${name}` : "");
  return [
    ...bills.map((r): Item => ({
      id: r.id,
      title: `New bill: ${r.name}`,
      detail: `${labelOf(BILL_CATEGORIES, r.category)} · ${r.recurrence === "monthly" ? "Monthly, first due" : "One time, due"} ${formatDate(r.dueDate)}${by(r.requestedByName)}`,
      note: r.description,
      reason: r.decisionNote,
      amount: r.expectedAmount,
      status: r.status,
      createdAt: r.createdAt,
      approve: approveBillRequestAction,
      reject: rejectBillRequestAction,
      withdraw: cancelBillRequestAction,
    })),
    ...payments.map((r): Item => ({
      id: r.id,
      title: `Payment: ${r.billName}`,
      detail: `${labelOf(PAYMENT_METHODS, r.method)} on ${formatDate(r.paymentDate)}${r.referenceNumber ? ` · ref ${r.referenceNumber}` : ""}${by(r.requestedByName)}`,
      note: r.notes,
      reason: r.decisionNote,
      amount: r.amount,
      status: r.status,
      createdAt: r.createdAt,
      approve: approvePaymentRequestAction,
      reject: rejectPaymentRequestAction,
      withdraw: cancelPaymentRequestAction,
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Rejected bills the submitter still sees, so they can read the reason. */
const SHOWN_REJECTED = 3;

/**
 * Bills waiting for approval. The administrator approves or rejects them; a member sees their own
 * submissions (the server only sends them those) and can withdraw one that is still waiting.
 */
export function BillApprovals({
  bills,
  payments,
  canManage,
}: {
  bills: BillRequestRecord[];
  payments: PaymentRequestRecord[];
  canManage: boolean;
}) {
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  const requests = toItems(bills, payments, canManage);
  const waiting = requests.filter((r) => r.status === "pending");
  const rejected = canManage ? [] : requests.filter((r) => r.status === "rejected").slice(0, SHOWN_REJECTED);
  const shown = [...waiting, ...rejected];
  if (shown.length === 0) return null;

  function run(task: () => Promise<{ ok: boolean; message?: string }>) {
    startTransition(async () => {
      const r = await task();
      if (r.ok) toast.success(r.message ?? "Done.");
      else toast.error(r.message ?? "Something went wrong.");
      setRejecting(null);
      setNote("");
    });
  }

  return (
    <section aria-label="Bills waiting for approval" className="mb-5">
      <h2 className="mb-2 text-base font-semibold">
        {canManage ? `Waiting for your approval (${waiting.length})` : "Waiting for the administrator"}
      </h2>
      <ul className="grid gap-2">
        {shown.map((r) => (
          <li key={r.id} className="rounded-xl border bg-card p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{r.title}</p>
                <p className="text-sm text-muted-foreground">{r.detail}</p>
                {r.note ? <p className="text-sm text-muted-foreground">{r.note}</p> : null}
                {r.status === "rejected" && r.reason ? <p className="text-sm text-negative">{r.reason}</p> : null}
              </div>
              <div className="flex items-center gap-2">
                <p className="font-semibold tabular-nums">{formatPeso(r.amount)}</p>
                <Badge
                  variant="outline"
                  className={r.status === "rejected" ? "border-negative/30 text-negative" : "border-primary/40 text-primary"}
                >
                  {r.status === "rejected" ? "Rejected" : "Waiting"}
                </Badge>
              </div>
            </div>

            {r.status !== "pending" ? null : canManage ? (
              rejecting === r.id ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Input
                    aria-label="Reason for rejecting"
                    placeholder="Reason (optional)"
                    value={note}
                    maxLength={300}
                    onChange={(e) => setNote(e.target.value)}
                    className="min-w-48 flex-1"
                  />
                  <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => r.reject(r.id, note))}>
                    Confirm reject
                  </Button>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => setRejecting(null)}>
                    Back
                  </Button>
                </div>
              ) : (
                <div className="mt-2.5 flex gap-2">
                  <Button size="sm" disabled={pending} onClick={() => run(() => r.approve(r.id))}>
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => {
                      setRejecting(r.id);
                      setNote("");
                    }}
                  >
                    Reject
                  </Button>
                </div>
              )
            ) : (
              <Button size="sm" variant="outline" className="mt-2.5" disabled={pending} onClick={() => run(() => r.withdraw(r.id))}>
                Withdraw
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

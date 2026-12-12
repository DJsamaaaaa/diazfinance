"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { HandCoins, History, Plus } from "lucide-react";
import { cancelRequestAction } from "@/actions/requests";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { RepaymentDialog } from "@/components/requests/repayment-dialog";
import { RepaymentsDialog } from "@/components/requests/repayments-dialog";
import { RequestDialog } from "@/components/requests/request-dialog";
import { RespondDialog } from "@/components/requests/respond-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/finance/dates";
import { daysBetween } from "@/lib/finance/savings";
import { owed, requestState, STATE_LABEL, type RequestState } from "@/lib/finance/requests";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { FamilyMemberRecord, MemberRequestRecord } from "@/types/models";

type Tab = "received" | "sent" | "all";
type Dialog =
  | { kind: "new" }
  | { kind: "respond"; request: MemberRequestRecord; decision: "accept" | "deny" }
  | { kind: "repay"; request: MemberRequestRecord }
  | { kind: "history"; requestId: string }
  | null;

const STATE_TONE: Record<RequestState, string> = {
  pending: "border-primary/40 bg-primary/10 text-primary",
  denied: "border-negative/30 bg-negative/10 text-negative",
  cancelled: "border-border bg-muted text-muted-foreground",
  given: "border-positive/30 bg-positive/10 text-positive",
  owing: "border-primary/40 bg-primary/10 text-primary",
  overdue: "border-negative/30 bg-negative/10 text-negative",
  repaid: "border-positive/30 bg-positive/10 text-positive",
};

export function RequestsManager({
  requests,
  askable,
  memberId,
  isAdmin,
  today,
}: {
  requests: MemberRequestRecord[];
  askable: FamilyMemberRecord[];
  /** The signed-in person's family profile, or null if their login is not linked yet. */
  memberId: string | null;
  isAdmin: boolean;
  today: string;
}) {
  const received = requests.filter((r) => r.receiverMemberId === memberId);
  const sent = requests.filter((r) => r.requesterMemberId === memberId);
  const waitingForMe = received.filter((r) => r.status === "pending").length;

  const tabs: { id: Tab; label: string; count: number }[] = [
    ...(memberId ? [{ id: "received" as const, label: "Received", count: received.length }, { id: "sent" as const, label: "Sent", count: sent.length }] : []),
    ...(isAdmin ? [{ id: "all" as const, label: "Everyone", count: requests.length }] : []),
  ];
  const [tab, setTab] = useState<Tab>(tabs[0]?.id ?? "sent");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const close = () => setDialog(null);

  const list = tab === "received" ? received : tab === "sent" ? sent : requests;
  const live = (id: string) => requests.find((r) => r.id === id);

  function cancel(id: string) {
    startTransition(async () => {
      const result = await cancelRequestAction(id);
      if (result.ok) toast.success(result.message ?? "Cancelled.");
      else toast.error(result.message ?? "Could not cancel.");
      setConfirmCancel(null);
    });
  }

  function card(r: MemberRequestRecord) {
    const state = requestState(r, today);
    const iAmAsked = r.receiverMemberId === memberId;
    const iAsked = r.requesterMemberId === memberId;
    const loan = r.kind === "loan";
    const accepted = r.status === "accepted";
    const canRecord = loan && accepted && owed(r) > 0 && (iAmAsked || isAdmin);
    const title = iAmAsked ? `${r.requesterName} asks you` : iAsked ? `You asked ${r.receiverName}` : `${r.requesterName} asked ${r.receiverName}`;
    const pct = loan && r.amount > 0 ? Math.min(100, Math.round((r.repaidAmount / r.amount) * 100)) : 0;
    const late = state === "overdue" && r.repaymentDueDate ? daysBetween(r.repaymentDueDate, today) : 0;

    return (
      <li key={r.id} className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold tracking-tight tabular-nums">{formatPeso(r.amount)}</p>
          </div>
          <div className="flex flex-wrap justify-end gap-1.5">
            <Badge variant="outline" className="border-border text-muted-foreground">
              {loan ? "To be paid back" : "Important need"}
            </Badge>
            <Badge variant="outline" className={STATE_TONE[state]}>
              {STATE_LABEL[state]}
            </Badge>
          </div>
        </div>
        {r.reason ? <p className="mt-2 text-sm">{r.reason}</p> : null}
        <p className="mt-1 text-xs text-muted-foreground">
          Sent {formatDate(r.createdAt.slice(0, 10))}
          {r.decidedAt ? ` · ${r.status === "accepted" ? "accepted" : r.status === "denied" ? "denied" : "cancelled"} ${formatDate(r.decidedAt.slice(0, 10))}` : ""}
        </p>
        {r.status === "denied" && r.decisionNote ? <p className="mt-1 text-sm text-muted-foreground">“{r.decisionNote}”</p> : null}

        {loan && accepted ? (
          <div className="mt-3 grid gap-1.5">
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${pct}% paid back`}>
              <div className={cn("h-full rounded-full", state === "overdue" ? "bg-negative" : "bg-positive")} style={{ width: `${pct}%` }} />
            </div>
            <p className="text-sm tabular-nums">
              {formatPeso(r.repaidAmount)} paid back · <span className="font-semibold">{formatPeso(owed(r))} left</span>
            </p>
            {r.repaymentDueDate ? (
              <p className={cn("text-sm", state === "overdue" ? "text-negative" : "text-muted-foreground")}>
                {state === "repaid"
                  ? `Pay-back date was ${formatDate(r.repaymentDueDate)}.`
                  : state === "overdue"
                    ? `Was due ${formatDate(r.repaymentDueDate)} (${late} ${late === 1 ? "day" : "days"} ago).`
                    : `Pay back by ${formatDate(r.repaymentDueDate)}.`}
              </p>
            ) : null}
          </div>
        ) : null}
        {!loan && accepted ? <p className="mt-2 text-sm text-muted-foreground">A gift for an important need. Nothing to pay back.</p> : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {iAmAsked && r.status === "pending" ? (
            <>
              <Button size="sm" onClick={() => setDialog({ kind: "respond", request: r, decision: "accept" })}>
                Accept
              </Button>
              <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "respond", request: r, decision: "deny" })}>
                Deny
              </Button>
            </>
          ) : null}
          {iAsked && r.status === "pending" ? (
            confirmCancel === r.id ? (
              <span className="flex items-center gap-2">
                <Button size="sm" variant="destructive" disabled={pending} onClick={() => cancel(r.id)}>
                  {pending ? "Cancelling…" : "Confirm cancel"}
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmCancel(null)}>
                  Keep it
                </Button>
              </span>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setConfirmCancel(r.id)}>
                Cancel request
              </Button>
            )
          ) : null}
          {canRecord ? (
            <Button size="sm" onClick={() => setDialog({ kind: "repay", request: r })}>
              Record repayment
            </Button>
          ) : null}
          {loan && accepted ? (
            <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "history", requestId: r.id })}>
              <History aria-hidden /> Repayments
            </Button>
          ) : null}
        </div>
      </li>
    );
  }

  return (
    <>
      <PageHeader
        title="Requests"
        description="Ask a family member for money, or answer a request. An important need is a gift; a loan is paid back by the date they set, in parts if needed."
        actions={
          memberId ? (
            <Button onClick={() => setDialog({ kind: "new" })} disabled={askable.length === 0}>
              <Plus aria-hidden /> Ask for money
            </Button>
          ) : null
        }
      />
      {!memberId ? (
        <p className="mb-4 rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          {isAdmin
            ? "Your login is not linked to a family member profile, so you can read every request but not send or answer one."
            : "Your login is not linked to a family member profile yet. Ask the administrator to link it before you use requests."}
        </p>
      ) : askable.length === 0 ? (
        <p className="mb-4 rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Nobody else has a login linked to a family profile yet, so there is no one to ask.
        </p>
      ) : null}

      {tabs.length > 0 ? (
        <div role="tablist" aria-label="Requests" className="mb-4 flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors sm:flex-none",
                tab === t.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {t.id === "received" && waitingForMe > 0 ? (
                <span className="ml-1.5 rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground">{waitingForMe}</span>
              ) : (
                <span className="ml-1.5 text-xs text-muted-foreground">{t.count}</span>
              )}
            </button>
          ))}
        </div>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          icon={<HandCoins />}
          title={tab === "received" ? "No requests for you" : tab === "sent" ? "You have not asked anyone" : "No requests yet"}
          description={tab === "received" ? "When a family member asks you for money, it shows up here." : "Use “Ask for money” to send a request."}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">{list.map(card)}</ul>
      )}

      {dialog?.kind === "new" ? <RequestDialog members={askable} onClose={close} /> : null}
      {dialog?.kind === "respond" ? <RespondDialog request={dialog.request} decision={dialog.decision} today={today} onClose={close} /> : null}
      {dialog?.kind === "repay" ? <RepaymentDialog request={dialog.request} today={today} onClose={close} /> : null}
      {dialog?.kind === "history" && live(dialog.requestId) ? (
        <RepaymentsDialog request={live(dialog.requestId)!} canVoid={isAdmin || live(dialog.requestId)!.receiverMemberId === memberId} onClose={close} />
      ) : null}
    </>
  );
}

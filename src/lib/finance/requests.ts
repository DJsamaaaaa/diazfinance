// Member requests (one family member asks another for money). Pure functions, so the rules can be
// tested without Firebase. Everything is integer centavos.
//
// Two kinds, chosen by the person asking:
//   need  an important need. If accepted the money is a gift: nothing to pay back.
//   loan  must be paid back. The person asked sets the repayment date when accepting; the
//         borrower may pay back in parts until nothing is owed.
//
// These requests never change the household's available balance: the money moves between two
// people inside the same family, so the family total is the same before and after.

import { daysBetween } from "@/lib/finance/savings";
import { addDays, formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { MemberRequestRecord } from "@/types/models";
import type { AppNotification } from "@/lib/finance/notifications";

type Req = Pick<
  MemberRequestRecord,
  "kind" | "status" | "amount" | "repaidAmount" | "repaymentDueDate"
>;

export const owed = (r: Pick<Req, "amount" | "repaidAmount">) => Math.max(0, r.amount - r.repaidAmount);

export type RequestState =
  | "pending"
  | "denied"
  | "cancelled"
  /** Accepted need: a gift, nothing owed. */
  | "given"
  | "owing"
  | "overdue"
  | "repaid";

/** Worked out when you look, never stored (same idea as bill status). */
export function requestState(r: Req, today: string): RequestState {
  if (r.status === "pending") return "pending";
  if (r.status === "denied") return "denied";
  if (r.status === "cancelled") return "cancelled";
  if (r.kind === "need") return "given";
  if (owed(r) === 0) return "repaid";
  return r.repaymentDueDate && r.repaymentDueDate < today ? "overdue" : "owing";
}

export const STATE_LABEL: Record<RequestState, string> = {
  pending: "Waiting for an answer",
  denied: "Denied",
  cancelled: "Cancelled",
  given: "Given, no repayment",
  owing: "To be repaid",
  overdue: "Overdue",
  repaid: "Fully repaid",
};

// ---- dashboard totals for one person -------------------------------------------------

export type LoanSummary = {
  /** Gifts received for important needs (accepted, no repayment). */
  received: number;
  /** Loans you borrowed: total, repaid, still owed. */
  borrowed: number;
  repaid: number;
  youOwe: number;
  /** Loans you lent that are still owed to you. */
  owedToYou: number;
  /** Gifts you gave. */
  given: number;
  /** Earliest repayment date among loans you still owe, and whether it has passed. */
  nextDue: { date: string; overdue: boolean } | null;
  /** Requests waiting for YOU to answer. */
  waitingForYou: number;
  /** Your own requests nobody has answered yet. */
  waitingOnOthers: number;
  hasAny: boolean;
};

export function loanSummary(requests: readonly MemberRequestRecord[], memberId: string, today: string): LoanSummary {
  const s: LoanSummary = {
    received: 0, borrowed: 0, repaid: 0, youOwe: 0, owedToYou: 0, given: 0,
    nextDue: null, waitingForYou: 0, waitingOnOthers: 0, hasAny: false,
  };
  for (const r of requests) {
    const mine = r.requesterMemberId === memberId;
    const theirs = r.receiverMemberId === memberId;
    if (!mine && !theirs) continue;
    s.hasAny = true;
    if (r.status === "pending") {
      if (theirs) s.waitingForYou += 1;
      else s.waitingOnOthers += 1;
      continue;
    }
    if (r.status !== "accepted") continue;
    if (r.kind === "need") {
      if (mine) s.received += r.amount;
      else s.given += r.amount;
      continue;
    }
    if (mine) {
      s.borrowed += r.amount;
      s.repaid += r.repaidAmount;
      s.youOwe += owed(r);
      if (owed(r) > 0 && r.repaymentDueDate && (!s.nextDue || r.repaymentDueDate < s.nextDue.date)) {
        s.nextDue = { date: r.repaymentDueDate, overdue: r.repaymentDueDate < today };
      }
    } else {
      s.owedToYou += owed(r);
    }
  }
  return s;
}

// ---- notifications for one person ----------------------------------------------------

export const REQUEST_NEWS_DAYS = 7;
export const REPAY_SOON_DAYS = 7;

/** What this person should know about their requests. Pure; the page merges these with bill news. */
export function buildRequestNotifications(
  requests: readonly MemberRequestRecord[],
  memberId: string,
  today: string,
): AppNotification[] {
  const out: AppNotification[] = [];
  const since = addDays(today, -REQUEST_NEWS_DAYS);
  const day = (iso: string | null) => (iso ? iso.slice(0, 10) : today);

  for (const r of requests) {
    const mine = r.requesterMemberId === memberId;
    const theirs = r.receiverMemberId === memberId;
    if (!mine && !theirs) continue;
    const href = "/requests";

    if (r.status === "pending" && theirs) {
      out.push({
        id: `req-in-${r.id}`, kind: "request-in", href, date: day(r.createdAt),
        title: `${r.requesterName} asks you for ${formatPeso(r.amount)}`,
        detail: `${r.kind === "need" ? "An important need, no repayment." : "To be paid back."} Open it to accept or deny.`,
      });
    } else if (r.status === "accepted" || r.status === "denied") {
      const decided = day(r.decidedAt);
      if (mine && decided >= since) {
        out.push({
          id: `req-out-${r.id}`, kind: "request-result", href, date: decided,
          title: `${r.receiverName} ${r.status === "accepted" ? "accepted" : "denied"} your request for ${formatPeso(r.amount)}`,
          detail:
            r.status === "accepted" && r.kind === "loan" && r.repaymentDueDate
              ? `Please pay it back by ${formatDate(r.repaymentDueDate)}.`
              : r.status === "accepted" ? "It is a gift. Nothing to pay back." : r.decisionNote || "No reason was given.",
        });
      }
    }

    if (r.status === "accepted" && r.kind === "loan" && owed(r) > 0 && r.repaymentDueDate) {
      const left = formatPeso(owed(r));
      const days = daysBetween(r.repaymentDueDate, today);
      if (r.repaymentDueDate < today) {
        out.push({
          id: `loan-overdue-${r.id}`, kind: "loan-overdue", href, date: r.repaymentDueDate,
          title: mine ? `Your repayment to ${r.receiverName} is overdue` : `${r.requesterName}'s repayment to you is overdue`,
          detail: `${left} still owed. It was due ${formatDate(r.repaymentDueDate)} (${days} ${days === 1 ? "day" : "days"} ago).`,
        });
      } else if (r.repaymentDueDate <= addDays(today, REPAY_SOON_DAYS)) {
        const left_ = daysBetween(today, r.repaymentDueDate);
        out.push({
          id: `loan-soon-${r.id}`, kind: "loan-due-soon", href, date: r.repaymentDueDate,
          title: mine
            ? `Repay ${r.receiverName} ${left_ === 0 ? "today" : left_ === 1 ? "tomorrow" : `in ${left_} days`}`
            : `${r.requesterName} repays you ${left_ === 0 ? "today" : left_ === 1 ? "tomorrow" : `in ${left_} days`}`,
          detail: `${left} due by ${formatDate(r.repaymentDueDate)}.`,
        });
      }
    }
  }
  return out;
}

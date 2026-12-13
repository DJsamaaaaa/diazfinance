// Notifications about bills that members submitted for approval. Pure, so it can be tested
// without Firebase.

import { addDays, formatDate, localDateOf } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { AppNotification } from "@/lib/finance/notifications";
import type { BillRequestRecord, PaymentRequestRecord } from "@/types/models";

export const BILL_DECISION_NEWS_DAYS = 7;

export function buildBillRequestNotifications(
  requests: readonly BillRequestRecord[],
  viewer: { uid: string; isAdmin: boolean },
  today: string,
): AppNotification[] {
  const out: AppNotification[] = [];
  const since = addDays(today, -BILL_DECISION_NEWS_DAYS);
  for (const r of requests) {
    const amount = formatPeso(r.expectedAmount);
    if (r.status === "pending" && viewer.isAdmin) {
      out.push({
        id: `bill-approval-${r.id}`,
        kind: "bill-approval",
        title: `${r.requestedByName} added a bill: ${r.name}`,
        detail: `${amount}, due ${formatDate(r.dueDate)}. It is waiting for your approval.`,
        href: "/bills",
        date: localDateOf(r.createdAt),
      });
    } else if ((r.status === "approved" || r.status === "rejected") && r.requestedBy === viewer.uid && r.decidedAt) {
      const date = localDateOf(r.decidedAt);
      if (date < since) continue;
      out.push({
        id: `bill-result-${r.id}`,
        kind: "bill-result",
        title: `Your bill "${r.name}" was ${r.status}`,
        detail: r.status === "approved" ? `${amount} is now on the bills list.` : r.decisionNote || "No reason was given.",
        href: "/bills",
        date,
      });
    }
  }
  return out;
}

export function buildPaymentRequestNotifications(
  requests: readonly PaymentRequestRecord[],
  viewer: { uid: string; isAdmin: boolean },
  today: string,
): AppNotification[] {
  const out: AppNotification[] = [];
  const since = addDays(today, -BILL_DECISION_NEWS_DAYS);
  for (const r of requests) {
    const amount = formatPeso(r.amount);
    if (r.status === "pending" && viewer.isAdmin) {
      out.push({
        id: `payment-approval-${r.id}`,
        kind: "bill-approval",
        title: `${r.requestedByName} paid towards ${r.billName}`,
        detail: `${amount} on ${formatDate(r.paymentDate)}. It is waiting for your approval.`,
        href: "/bills",
        date: localDateOf(r.createdAt),
      });
    } else if ((r.status === "approved" || r.status === "rejected") && r.requestedBy === viewer.uid && r.decidedAt) {
      const date = localDateOf(r.decidedAt);
      if (date < since) continue;
      out.push({
        id: `payment-result-${r.id}`,
        kind: "bill-result",
        title: `Your payment on "${r.billName}" was ${r.status}`,
        detail: r.status === "approved" ? `${amount} now counts as paid.` : r.decisionNote || "No reason was given.",
        href: "/bills",
        date,
      });
    }
  }
  return out;
}

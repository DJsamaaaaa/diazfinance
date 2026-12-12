// Notifications are worked out from the bills and payments when a page loads: no scheduler,
// no stored "unread" state, nothing to go stale. Pure so it can be tested without Firebase.

import { billStatus, outstanding, sum } from "@/lib/finance/calc";
import { addDays, formatDate } from "@/lib/finance/dates";
import { daysBetween } from "@/lib/finance/savings";
import { formatPeso } from "@/lib/money";

export type NotificationKind = "overdue" | "due-soon" | "unpaid" | "payment";

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  /** Where tapping it should go. */
  href: string;
  /** "YYYY-MM-DD" used for ordering and display. */
  date: string;
};

type Instance = { id: string; name: string; dueDate: string; expectedAmount: number; paidAmount: number; month: string };
type Payment = { id: string; billInstanceId: string; amount: number; paymentDate: string; recordedByName: string };

/** How far ahead a bill counts as "due soon", and how far back a payment still counts as news. */
export const DUE_SOON_DAYS = 7;
export const RECENT_PAYMENT_DAYS = 7;

export function buildNotifications(input: {
  today: string;
  /** Bill instances with something still owed (settled = false). */
  unsettled: readonly Instance[];
  /** Non-voided payments from roughly the last week. */
  payments: readonly Payment[];
  /** Names for the payments' bills, by instance id. */
  billNames: ReadonlyMap<string, string>;
}): AppNotification[] {
  const { today } = input;
  const open = input.unsettled.filter((b) => outstanding(b) > 0);
  const out: AppNotification[] = [];

  for (const b of open) {
    const left = formatPeso(outstanding(b));
    const status = billStatus(b, today);
    if (status === "overdue") {
      const days = daysBetween(b.dueDate, today);
      out.push({
        id: `overdue-${b.id}`,
        kind: "overdue",
        title: `${b.name} is overdue`,
        detail: `${left} still owed. It was due ${formatDate(b.dueDate)} (${days} ${days === 1 ? "day" : "days"} ago).`,
        href: `/bills?month=${b.month}`,
        date: b.dueDate,
      });
    } else if (b.dueDate <= addDays(today, DUE_SOON_DAYS)) {
      const days = daysBetween(today, b.dueDate);
      out.push({
        id: `soon-${b.id}`,
        kind: "due-soon",
        title: `${b.name} is due ${days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}`,
        detail: `${left} to pay by ${formatDate(b.dueDate)}.`,
        href: `/bills?month=${b.month}`,
        date: b.dueDate,
      });
    }
  }

  if (open.length > 0) {
    out.push({
      id: "unpaid-summary",
      kind: "unpaid",
      title: `${open.length} unpaid ${open.length === 1 ? "bill" : "bills"}`,
      detail: `${formatPeso(sum(open.map(outstanding)))} is still owed across all months.`,
      href: "/bills",
      date: today,
    });
  }

  const since = addDays(today, -RECENT_PAYMENT_DAYS);
  for (const p of input.payments) {
    if (p.paymentDate < since || p.paymentDate > today) continue;
    out.push({
      id: `paid-${p.id}`,
      kind: "payment",
      title: `Payment recorded: ${input.billNames.get(p.billInstanceId) ?? "a bill"}`,
      detail: `${p.recordedByName || "Someone"} paid ${formatPeso(p.amount)} on ${formatDate(p.paymentDate)}.`,
      href: "/bills",
      date: p.paymentDate,
    });
  }

  // Most urgent first: overdue (oldest due first), due soon (soonest first), the summary, then payments (newest first).
  const rank: Record<NotificationKind, number> = { overdue: 0, "due-soon": 1, unpaid: 2, payment: 3 };
  return out.sort(
    (a, b) =>
      rank[a.kind] - rank[b.kind] ||
      (a.kind === "payment" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) ||
      a.id.localeCompare(b.id),
  );
}

/** What the bell badge counts: things that need action, not the summary or payment news. */
export const needsAttention = (n: AppNotification) => n.kind === "overdue" || n.kind === "due-soon";

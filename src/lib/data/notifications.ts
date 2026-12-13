import "server-only";
import { cache } from "react";
import { listInstancesByIds, listPaymentsInRange, listUnsettledInstances } from "@/lib/data/bills";
import { buildNotifications, needsAttention, RECENT_PAYMENT_DAYS, sortNotifications, type AppNotification } from "@/lib/finance/notifications";
import { buildRequestNotifications } from "@/lib/finance/requests";
import { listRequestsFor } from "@/lib/data/requests";
import { listBillRequests, listPaymentRequests } from "@/lib/data/bill-requests";
import { buildBillRequestNotifications, buildPaymentRequestNotifications } from "@/lib/finance/bill-requests";
import type { Actor } from "@/lib/finance/access";
import { addDays, todayLocal } from "@/lib/finance/dates";

/**
 * Worked out from the bills and payments each time it is asked for (memoized per request),
 * so there is nothing to schedule and nothing that can go out of date.
 */
export const getNotifications = cache(async (): Promise<AppNotification[]> => {
  const today = todayLocal();
  const [unsettled, payments] = await Promise.all([
    listUnsettledInstances(),
    listPaymentsInRange({ from: addDays(today, -RECENT_PAYMENT_DAYS), to: today }),
  ]);
  const known = new Set(unsettled.map((b) => b.id));
  const extra = await listInstancesByIds(payments.map((p) => p.billInstanceId).filter((id) => !known.has(id)));
  const billNames = new Map([...unsettled, ...extra].map((b) => [b.id, b.name]));
  return buildNotifications({ today, unsettled, payments, billNames });
});

export async function getAttentionCount(): Promise<number> {
  return (await getNotifications()).filter(needsAttention).length;
}

// ---- per person: bills (everyone sees the same) + this person's member requests ---------

/** Bill news plus what this person should know about their member requests, most urgent first. */
export const getNotificationsFor = cache(async (actor: Actor): Promise<AppNotification[]> => {
  const today = todayLocal();
  const [bills, submitted, paid, requests] = await Promise.all([
    getNotifications(),
    listBillRequests(actor),
    listPaymentRequests(actor),
    actor.familyMemberId ? listRequestsFor(actor) : Promise.resolve([]),
  ]);
  const mine = actor.familyMemberId ? buildRequestNotifications(requests, actor.familyMemberId, today) : [];
  const viewer = { uid: actor.uid, isAdmin: actor.role === "admin" };
  const approvals = [
    ...buildBillRequestNotifications(submitted, viewer, today),
    ...buildPaymentRequestNotifications(paid, viewer, today),
  ];
  return sortNotifications([...bills, ...approvals, ...mine]);
});

export async function getAttentionCountFor(actor: Actor): Promise<number> {
  return (await getNotificationsFor(actor)).filter(needsAttention).length;
}

import "server-only";
import { cache } from "react";
import { listInstancesByIds, listPaymentsInRange, listUnsettledInstances } from "@/lib/data/bills";
import { buildNotifications, needsAttention, RECENT_PAYMENT_DAYS, type AppNotification } from "@/lib/finance/notifications";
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

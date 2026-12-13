import Link from "next/link";
import { AlertTriangle, Bell, CalendarClock, CheckCircle2, HandCoins, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth/dal";
import { getNotificationsFor } from "@/lib/data/notifications";
import { needsAttention, type NotificationKind } from "@/lib/finance/notifications";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { cn } from "@/lib/utils";

export const metadata = { title: "Notifications · Diaz Finance" };

const STYLE: Record<NotificationKind, { icon: typeof Bell; tone: string }> = {
  overdue: { icon: AlertTriangle, tone: "bg-negative/10 text-negative" },
  "due-soon": { icon: CalendarClock, tone: "bg-primary/15 text-primary" },
  unpaid: { icon: Wallet, tone: "bg-muted text-muted-foreground" },
  payment: { icon: CheckCircle2, tone: "bg-positive/10 text-positive" },
  "request-in": { icon: HandCoins, tone: "bg-primary/15 text-primary" },
  "request-result": { icon: HandCoins, tone: "bg-muted text-muted-foreground" },
  "loan-overdue": { icon: AlertTriangle, tone: "bg-negative/10 text-negative" },
  "loan-due-soon": { icon: CalendarClock, tone: "bg-primary/15 text-primary" },
  "bill-approval": { icon: CalendarClock, tone: "bg-primary/15 text-primary" },
  "bill-result": { icon: CheckCircle2, tone: "bg-muted text-muted-foreground" },
};

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await getNotificationsFor(user);
  const attention = items.filter(needsAttention).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Bills that are overdue or coming up, payments recorded this week, and your money requests. Worked out fresh every time you open this page."
      />
      {items.length === 0 ? (
        <EmptyState
          icon={<Bell />}
          title="You're all caught up"
          description="No unpaid bills, no recent payments and no open requests."
        />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
            {attention > 0 ? `${attention} ${attention === 1 ? "item needs" : "items need"} your attention.` : "Nothing needs your attention."}
          </p>
          <ul className="grid gap-2">
            {items.map((n) => {
              const { icon: Icon, tone } = STYLE[n.kind];
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    className="flex items-start gap-3 rounded-xl border bg-card p-3.5 transition-colors hover:bg-muted/50 active:bg-muted"
                  >
                    <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-full", tone)}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold">{n.title}</span>
                      <span className="block text-sm text-muted-foreground">{n.detail}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

import Link from "next/link";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";

/** Bell with a count of bills that need attention (overdue or due within a week). */
export function NotificationBell({ count, className }: { count: number; className?: string }) {
  const label = count > 0 ? `Notifications, ${count} need attention` : "Notifications";
  return (
    <Link
      href="/notifications"
      aria-label={label}
      className={cn("relative grid size-10 place-items-center rounded-full hover:bg-muted", className)}
    >
      <Bell className="size-5" aria-hidden />
      {count > 0 ? (
        <span
          aria-hidden
          className="absolute top-0.5 right-0.5 grid min-w-4.5 place-items-center rounded-full bg-negative px-1 text-[11px] leading-4.5 font-bold text-background"
        >
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
    </Link>
  );
}

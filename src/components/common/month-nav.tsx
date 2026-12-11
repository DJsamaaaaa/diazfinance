import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, currentMonth, formatMonth } from "@/lib/finance/dates";
import { cn } from "@/lib/utils";

const step =
  "grid size-11 shrink-0 place-items-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:size-9";

/** Previous / next month links driven by `?month=YYYY-MM`. Server component, no JS needed. */
export function MonthNav({ month, className }: { month: string; className?: string }) {
  const now = currentMonth();
  return (
    <nav aria-label="Month" className={cn("flex items-center gap-2", className)}>
      <Link href={`?month=${addMonths(month, -1)}`} className={step} aria-label="Previous month" scroll={false}>
        <ChevronLeft className="size-5 sm:size-4" aria-hidden />
      </Link>
      <p className="min-w-36 text-center text-base font-semibold" aria-live="polite">
        {formatMonth(month)}
      </p>
      <Link href={`?month=${addMonths(month, 1)}`} className={step} aria-label="Next month" scroll={false}>
        <ChevronRight className="size-5 sm:size-4" aria-hidden />
      </Link>
      {month !== now ? (
        <Link
          href={`?month=${now}`}
          scroll={false}
          className="ml-1 rounded-lg px-2 py-2 text-sm font-medium text-primary hover:underline"
        >
          This month
        </Link>
      ) : null}
    </nav>
  );
}

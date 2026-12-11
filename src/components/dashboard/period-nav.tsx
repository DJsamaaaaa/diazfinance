import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MonthNav } from "@/components/common/month-nav";
import { currentMonth } from "@/lib/finance/dates";
import { cn } from "@/lib/utils";

const step =
  "grid size-11 shrink-0 place-items-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:size-9";

/** Month | Year switch plus the matching previous/next controls. Pure links, no JS. */
export function PeriodNav({ view, month, year }: { view: "month" | "year"; month: string; year: number }) {
  const thisYear = Number(currentMonth().slice(0, 4));
  const tab = (active: boolean) =>
    cn(
      "grid h-10 min-w-20 place-items-center rounded-md px-4 text-sm font-medium transition-colors sm:h-8",
      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div role="group" aria-label="View by" className="flex rounded-lg border bg-card p-0.5">
        <Link href={`?month=${view === "month" ? month : `${year}-${currentMonth().slice(5)}`}`} className={tab(view === "month")} aria-current={view === "month" ? "page" : undefined} scroll={false}>
          Month
        </Link>
        <Link href={`?view=year&year=${year}`} className={tab(view === "year")} aria-current={view === "year" ? "page" : undefined} scroll={false}>
          Year
        </Link>
      </div>
      {view === "month" ? (
        <MonthNav month={month} />
      ) : (
        <nav aria-label="Year" className="flex items-center gap-2">
          <Link href={`?view=year&year=${year - 1}`} className={step} aria-label="Previous year" scroll={false}>
            <ChevronLeft className="size-5 sm:size-4" aria-hidden />
          </Link>
          <p className="min-w-20 text-center text-base font-semibold" aria-live="polite">
            {year}
          </p>
          <Link href={`?view=year&year=${year + 1}`} className={step} aria-label="Next year" scroll={false}>
            <ChevronRight className="size-5 sm:size-4" aria-hidden />
          </Link>
          {year !== thisYear ? (
            <Link href={`?view=year&year=${thisYear}`} scroll={false} className="ml-1 rounded-lg px-2 py-2 text-sm font-medium text-primary hover:underline">
              This year
            </Link>
          ) : null}
        </nav>
      )}
    </div>
  );
}

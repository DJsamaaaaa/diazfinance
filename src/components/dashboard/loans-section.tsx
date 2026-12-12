import Link from "next/link";
import { StatCard } from "@/components/common/stat-card";
import { formatDate } from "@/lib/finance/dates";
import type { LoanSummary } from "@/lib/finance/requests";
import { formatPeso } from "@/lib/money";

/** The signed-in person's own member requests: what they owe, were given, or are owed. Not part of the household balance. */
export function LoansSection({ loans }: { loans: LoanSummary }) {
  if (!loans.hasAny) return null;
  const waiting = loans.waitingForYou + loans.waitingOnOthers;
  return (
    <section aria-label="Your money requests" className="mb-6">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">Your money requests</h2>
        <Link href="/requests" className="text-sm font-medium text-primary hover:underline">
          Open requests
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard
          label="You owe"
          value={formatPeso(loans.youOwe)}
          tone={loans.nextDue?.overdue ? "negative" : "neutral"}
          hint={
            loans.nextDue
              ? loans.nextDue.overdue
                ? `Overdue since ${formatDate(loans.nextDue.date)}`
                : `Next pay-back date ${formatDate(loans.nextDue.date)}`
              : loans.borrowed > 0
                ? "All paid back"
                : "Nothing borrowed"
          }
        />
        <StatCard
          label="Paid back so far"
          value={formatPeso(loans.repaid)}
          tone="positive"
          hint={loans.borrowed > 0 ? `of ${formatPeso(loans.borrowed)} borrowed` : undefined}
        />
        <StatCard label="Received, no repayment" value={formatPeso(loans.received)} hint="Important needs that were accepted" />
        <StatCard label="Owed to you" value={formatPeso(loans.owedToYou)} hint={loans.given > 0 ? `${formatPeso(loans.given)} given as gifts` : undefined} />
      </div>
      {waiting > 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {loans.waitingForYou > 0 ? `${loans.waitingForYou} ${loans.waitingForYou === 1 ? "request is" : "requests are"} waiting for your answer. ` : ""}
          {loans.waitingOnOthers > 0 ? `${loans.waitingOnOthers} of yours ${loans.waitingOnOthers === 1 ? "has" : "have"} not been answered yet.` : ""}
        </p>
      ) : null}
    </section>
  );
}

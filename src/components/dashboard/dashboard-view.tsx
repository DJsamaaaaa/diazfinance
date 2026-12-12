import Link from "next/link";
import { CalendarClock, ChevronRight, Receipt, TrendingUp, type LucideIcon } from "lucide-react";
import { BalanceTrendChart } from "@/components/charts/balance-trend-chart";
import { CategoryDonut } from "@/components/charts/category-donut";
import { IncomeSpendingChart } from "@/components/charts/income-spending-chart";
import { StatCard } from "@/components/common/stat-card";
import { LoansSection } from "@/components/dashboard/loans-section";
import { PeriodNav } from "@/components/dashboard/period-nav";
import { BillStatusBadge } from "@/components/bills/bill-status-badge";
import { formatDate, formatMonth, whenLabel } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { BillRow, DashboardData, TxRow } from "@/lib/data/dashboard";
import type { LoanSummary } from "@/lib/finance/requests";

const KIND: Record<TxRow["kind"], { icon: LucideIcon; label: string }> = {
  income: { icon: TrendingUp, label: "Income" },
  expense: { icon: Receipt, label: "Expense" },
  bill: { icon: CalendarClock, label: "Bill payment" },
};

function Panel({ title, href, linkLabel, children }: { title: string; href?: string; linkLabel?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {href ? (
          <Link href={href} className="inline-flex min-h-8 items-center gap-0.5 text-sm font-medium text-primary hover:underline">
            {linkLabel ?? "View all"} <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function BillList({ rows, today, empty }: { rows: BillRow[]; today: string; empty: string }) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="divide-y">
      {rows.map((b) => (
        <li key={b.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{b.name}</p>
            <p className={cn("text-sm", b.status === "overdue" ? "text-negative" : "text-muted-foreground")}>
              Due {formatDate(b.dueDate)} · {whenLabel(b.dueDate, today) === "Today" ? "today" : b.person}
            </p>
          </div>
          <div className="text-right">
            <p className={cn("font-semibold tabular-nums", b.status === "overdue" && "text-negative")}>{formatPeso(b.left)}</p>
            <BillStatusBadge status={b.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DashboardView({ data, today, loans }: { data: DashboardData; today: string; loans?: LoanSummary | null }) {
  const { cards } = data;
  const periodLabel = data.view.kind === "month" ? formatMonth(data.view.month) : String(data.view.year);
  const hasData = data.series.some((p) => p.income > 0 || p.spending > 0);
  const balanceTone = cards.balance < 0 ? "text-negative" : "text-positive";

  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Where the family&apos;s money stands, as of {formatDate(today)}.</p>
      </div>

      <div className="mb-4">
        <PeriodNav
          view={data.view.kind}
          month={data.view.kind === "month" ? data.view.month : `${data.year}-12`}
          year={data.year}
        />
      </div>

      <section aria-label="Available balance" className="mb-3 rounded-xl border bg-card p-4 sm:p-5">
        <p className="text-sm text-muted-foreground">Remaining available balance</p>
        <p className={cn("mt-1 text-4xl font-bold tracking-tight tabular-nums sm:text-5xl", balanceTone)}>{formatPeso(cards.balance)}</p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          At the end of {periodLabel}: opening balance plus income, minus expenses, bill payments and savings.
        </p>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
        <StatCard label={`Income, ${periodLabel}`} value={formatPeso(cards.income)} tone="positive" />
        <StatCard label={`Expenses, ${periodLabel}`} value={formatPeso(cards.expenses)} />
        <StatCard label={`Bills paid, ${periodLabel}`} value={formatPeso(cards.billPayments)} />
        <StatCard
          label="Unpaid bills"
          value={formatPeso(cards.unpaid)}
          tone={data.overdueTotal > 0 ? "negative" : "neutral"}
          hint={cards.unpaidCount ? `${cards.unpaidCount} bill${cards.unpaidCount === 1 ? "" : "s"} owed today` : "All caught up"}
        />
        <StatCard label="Total savings" value={formatPeso(cards.savings)} className="col-span-2 lg:col-span-1" />
      </div>

      {loans ? <LoansSection loans={loans} /> : null}

      {!hasData ? (
        <div className="mb-6 rounded-xl border border-dashed bg-card px-5 py-8 text-center">
          <p className="font-medium">No transactions in {data.year} yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Record income and expenses, and add your bills, and the charts below fill in on their own.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm font-medium text-primary">
            <Link href="/income" className="rounded-lg border px-3 py-2 hover:bg-muted">Record income</Link>
            <Link href="/expenses" className="rounded-lg border px-3 py-2 hover:bg-muted">Record an expense</Link>
            <Link href="/bills" className="rounded-lg border px-3 py-2 hover:bg-muted">Add a bill</Link>
          </div>
        </div>
      ) : null}

      <div className="mb-6 grid items-start gap-3 lg:grid-cols-2">
        <IncomeSpendingChart points={data.series} selectedMonth={data.selectedMonth} title={`Income vs. spending, ${data.year}`} />
        <BalanceTrendChart points={data.series} />
        <CategoryDonut
          title={`Where the money went, ${periodLabel}`}
          description="Expenses by category. Bill payments are shown on the Bills page."
          slices={data.categories}
        />
        <Panel title="Overdue bills" href="/bills" linkLabel="Open bills">
          <BillList rows={data.overdue} today={today} empty="Nothing is overdue." />
          {data.overdueTotal > 0 ? (
            <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">
              Total overdue <span className="font-semibold text-negative tabular-nums">{formatPeso(data.overdueTotal)}</span>
            </p>
          ) : null}
        </Panel>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <Panel title="Upcoming bills" href="/bills" linkLabel="Open bills">
          <BillList rows={data.upcoming} today={today} empty="No bills coming up." />
        </Panel>

        <Panel title={"Recent transactions"} href="/reports?report=transactions" linkLabel="History">
          {data.recent.length === 0 ? (
            <Empty>No transactions in {periodLabel}.</Empty>
          ) : (
            <ul className="divide-y">
              {data.recent.map((t) => {
                const k = KIND[t.kind];
                return (
                  <li key={t.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                      <k.icon className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{t.title}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        <span className="sr-only">{k.label}, </span>
                        <span className="max-sm:hidden">{k.label} · </span>
                        {t.person} · {whenLabel(t.date, today)}
                      </p>
                    </div>
                    <p className={cn("font-semibold tabular-nums", t.kind === "income" && "text-positive")}>
                      {t.kind === "income" ? "+" : "−"}
                      {formatPeso(t.amount)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Latest family activity">
          {data.activity.length === 0 ? (
            <Empty>Nothing yet.</Empty>
          ) : (
            <ul className="divide-y">
              {data.activity.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-sm">
                  <span>{a.text}</span>
                  <span className="shrink-0 text-muted-foreground">{a.when}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

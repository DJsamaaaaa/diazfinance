"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MonthTick } from "@/components/charts/month-tick";
import { ChartCard, TooltipBox, TooltipRow } from "@/components/charts/chart-frame";
import { AXIS_TICK, GRID_STROKE, SERIES, pesoTick, shortMonth } from "@/components/charts/chart-style";
import { formatMonth } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { MonthPoint } from "@/lib/finance/series";

type Datum = MonthPoint & { label: string };

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Datum }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <TooltipBox title={formatMonth(p.month)}>
      <TooltipRow color={SERIES.income} label="Income" value={formatPeso(p.income)} />
      <TooltipRow color={SERIES.spending} label="Spending" value={formatPeso(p.spending)} />
      <TooltipRow label="Expenses" value={formatPeso(p.expenses)} />
      <TooltipRow label="Bills paid" value={formatPeso(p.billPayments)} />
      <TooltipRow label="Net" value={formatPeso(p.net)} bold />
    </TooltipBox>
  );
}

/**
 * Income against spending for each month. "Spending" is expenses plus bill payments,
 * so a bill is counted once. When a month is selected the others recede.
 */
export function IncomeSpendingChart({
  points,
  selectedMonth,
  title = "Income vs. spending",
  description = "Spending is everyday expenses plus bill payments.",
}: {
  points: MonthPoint[];
  selectedMonth?: string | null;
  title?: string;
  description?: string;
}) {
  const data: Datum[] = points.map((p) => ({ ...p, label: shortMonth(p.month) }));
  const dim = (m: string) => (selectedMonth && m !== selectedMonth ? 0.35 : 1);
  const totalIn = points.reduce((a, p) => a + p.income, 0);
  const totalOut = points.reduce((a, p) => a + p.spending, 0);

  return (
    <ChartCard
      title={title}
      description={description}
      legend={[
        { label: "Income", color: SERIES.income },
        { label: "Spending", color: SERIES.spending },
      ]}
      table={{
        columns: ["Month", "Income", "Expenses", "Bills paid", "Net"],
        rows: points.map((p) => [formatMonth(p.month), formatPeso(p.income), formatPeso(p.expenses), formatPeso(p.billPayments), formatPeso(p.net)]),
      }}
    >
      <div role="img" aria-label={`${title}: income ${formatPeso(totalIn)} and spending ${formatPeso(totalOut)} across ${points.length} months. Open the table below for each month.`}>
        <ResponsiveContainer width="100%" height={250} initialDimension={{ width: 640, height: 250 }}>
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke={GRID_STROKE} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={<MonthTick />} interval={0} tickMargin={8} height={28} />
            <YAxis tickLine={false} axisLine={false} tick={AXIS_TICK} width={52} tickFormatter={pesoTick} />
            <Tooltip content={<Tip />} cursor={{ fill: "var(--muted)", fillOpacity: 0.4 }} />
            <Bar dataKey="income" fill={SERIES.income} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.month} fillOpacity={dim(d.month)} />
              ))}
            </Bar>
            <Bar dataKey="spending" fill={SERIES.spending} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.month} fillOpacity={dim(d.month)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

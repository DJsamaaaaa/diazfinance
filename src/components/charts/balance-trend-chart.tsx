"use client";

import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MonthTick } from "@/components/charts/month-tick";
import { ChartCard, TooltipBox, TooltipRow } from "@/components/charts/chart-frame";
import { AXIS_TICK, GRID_STROKE, SERIES, pesoTick, shortMonth } from "@/components/charts/chart-style";
import { formatMonth } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { MonthPoint } from "@/lib/finance/series";

type Datum = MonthPoint & { label: string; shown: number | null };

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Datum }[] }) {
  if (!active || !payload?.length || payload[0].payload.shown === null) return null;
  const p = payload[0].payload;
  return (
    <TooltipBox title={formatMonth(p.month)}>
      <TooltipRow color={SERIES.balance} label="Balance at month end" value={formatPeso(p.balance)} bold />
      <TooltipRow label="Net this month" value={formatPeso(p.net)} />
      {p.savingsNet !== 0 ? <TooltipRow label="Set aside in savings" value={formatPeso(p.savingsNet)} /> : null}
    </TooltipBox>
  );
}

/** Available balance at the end of each month. Months that haven't happened yet are left blank, not flat. */
export function BalanceTrendChart({ points }: { points: (MonthPoint & { future: boolean })[] }) {
  const data: Datum[] = points.map((p) => ({ ...p, label: shortMonth(p.month), shown: p.future ? null : p.balance }));
  const last = [...data].reverse().find((d) => d.shown !== null);

  return (
    <ChartCard
      title="Balance trend"
      description="What was available at the end of each month."
      table={{
        columns: ["Month", "Balance", "Net"],
        rows: data.filter((d) => d.shown !== null).map((p) => [formatMonth(p.month), formatPeso(p.balance), formatPeso(p.net)]),
      }}
    >
      <div role="img" aria-label={last ? `Balance trend. Latest balance ${formatPeso(last.balance)} at the end of ${formatMonth(last.month)}.` : "Balance trend"}>
        <ResponsiveContainer width="100%" height={220} initialDimension={{ width: 640, height: 220 }}>
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID_STROKE} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={<MonthTick />} interval={0} tickMargin={8} height={28} />
            <YAxis tickLine={false} axisLine={false} tick={AXIS_TICK} width={52} tickFormatter={pesoTick} />
            <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
            <Tooltip content={<Tip />} cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.5 }} />
            <Area
              type="monotone"
              dataKey="shown"
              stroke={SERIES.balance}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={SERIES.balance}
              fillOpacity={0.1}
              connectNulls={false}
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 4, fill: SERIES.balance, stroke: "var(--card)", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

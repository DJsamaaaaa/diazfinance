"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ChartCard, TooltipBox, TooltipRow } from "@/components/charts/chart-frame";
import { OTHER_COLOR, categoryColor, hasOwnColor } from "@/components/charts/chart-style";
import { sharePercent } from "@/lib/finance/series";
import { formatPeso } from "@/lib/money";

type Slice = { key: string; label: string; amount: number };

function Tip({ active, payload, total }: { active?: boolean; payload?: { payload: Slice }[]; total: number }) {
  if (!active || !payload?.length) return null;
  const s = payload[0].payload;
  return (
    <TooltipBox title={s.label}>
      <TooltipRow label="Amount" value={formatPeso(s.amount)} bold />
      <TooltipRow label="Share" value={`${sharePercent(s.amount, total)}%`} />
    </TooltipBox>
  );
}

/**
 * Breakdown by category. Categories with their own colour slot get it (colour follows the
 * category, never its rank); the rest fold into one grey slice. The list beside the ring
 * names and totals every category, so colour is never the only way to read it.
 */
export function CategoryDonut({
  title,
  description,
  slices,
  emptyText = "Nothing recorded for this period.",
}: {
  title: string;
  description?: string;
  slices: Slice[];
  emptyText?: string;
}) {
  const total = slices.reduce((a, s) => a + s.amount, 0);
  const ringSlices: Slice[] = slices.filter((s) => hasOwnColor(s.key));
  const folded = slices.filter((s) => !hasOwnColor(s.key));
  const foldedTotal = folded.reduce((a, s) => a + s.amount, 0);
  if (foldedTotal > 0) ringSlices.push({ key: "other", label: "Other categories", amount: foldedTotal });

  return (
    <ChartCard
      title={title}
      description={description}
      table={{
        columns: ["Category", "Amount", "Share"],
        rows: slices.map((s) => [s.label, formatPeso(s.amount), `${sharePercent(s.amount, total)}%`]),
      }}
    >
      {total === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div
            role="img"
            aria-label={`${title}: ${slices.map((s) => `${s.label} ${formatPeso(s.amount)}`).join(", ")}`}
            className="relative size-44 shrink-0"
          >
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 176, height: 176 }}>
              <PieChart>
                <Tooltip content={<Tip total={total} />} />
                <Pie
                  data={ringSlices}
                  dataKey="amount"
                  nameKey="label"
                  innerRadius="62%"
                  outerRadius="100%"
                  paddingAngle={ringSlices.length > 1 ? 2 : 0}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {ringSlices.map((s) => (
                    <Cell key={s.key} fill={s.key === "other" ? OTHER_COLOR : categoryColor(s.key)} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="text-base font-bold tabular-nums">{formatPeso(total)}</p>
            </div>
          </div>
          <ul className="w-full min-w-0 flex-1 grid gap-1.5">
            {slices.map((s) => (
              <li key={s.key} className="flex items-center gap-2 text-sm">
                <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: categoryColor(s.key) }} />
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                <span className="tabular-nums text-muted-foreground">{sharePercent(s.amount, total)}%</span>
                <span className="w-28 text-right font-medium tabular-nums">{formatPeso(s.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

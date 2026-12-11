import { SHORT_MONTHS } from "@/components/charts/chart-style";

type TickProps = { x?: number; y?: number; payload?: { value: string; index: number } };

/**
 * X-axis month label: "Jan" from sm up, a single letter on phones, where twelve
 * three-letter labels run together. The chart's table view carries the full names.
 */
export function MonthTick({ x = 0, y = 0, payload }: TickProps) {
  const i = payload ? payload.index : 0;
  const name = SHORT_MONTHS[i] ?? payload?.value ?? "";
  return (
    <text x={x} y={y} dy={4} textAnchor="middle" fill="var(--muted-foreground)" fontSize={12}>
      <tspan className="max-sm:hidden">{name}</tspan>
      <tspan className="sm:hidden">{name.slice(0, 1)}</tspan>
    </text>
  );
}

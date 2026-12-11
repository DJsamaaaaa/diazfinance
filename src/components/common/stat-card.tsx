import { cn } from "@/lib/utils";

const tones = {
  neutral: "text-foreground",
  positive: "text-positive",
  negative: "text-negative",
} as const;

/** A single figure with its label. `value` is already formatted (formatPeso). */
export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: keyof typeof tones;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border bg-card p-3.5 sm:p-4", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-xl font-bold tracking-tight tabular-nums sm:text-2xl", tones[tone])}>{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

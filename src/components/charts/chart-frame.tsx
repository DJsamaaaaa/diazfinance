import { cn } from "@/lib/utils";

/** Titled chart card with an accessible summary and a "table view" for every chart. */
export function ChartCard({
  title,
  description,
  legend,
  table,
  children,
  className,
}: {
  title: string;
  description?: string;
  legend?: { label: string; color: string }[];
  table?: { columns: string[]; rows: string[][] };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border bg-card p-4 sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {legend && legend.length > 1 ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground" aria-label="Legend">
            {legend.map((l) => (
              <li key={l.label} className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-sm" style={{ background: l.color }} />
                {l.label}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {children}
      {table ? (
        <details className="mt-3 text-sm">
          <summary className="inline-flex min-h-8 cursor-pointer items-center text-muted-foreground hover:text-foreground">
            View as table
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left tabular-nums">
              <thead>
                <tr className="text-muted-foreground">
                  {table.columns.map((c, i) => (
                    <th key={c} scope="col" className={cn("py-1 pr-3 font-medium", i > 0 && "text-right")}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r) => (
                  <tr key={r[0]} className="border-t">
                    {r.map((cell, i) => (
                      <td key={i} className={cn("py-1 pr-3", i > 0 && "text-right")}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </section>
  );
}

/** Tooltip shell shared by all charts, so hover cards look the same everywhere. */
export function TooltipBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-40 rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-lg">
      <p className="mb-1 font-semibold">{title}</p>
      <div className="grid gap-0.5">{children}</div>
    </div>
  );
}

export function TooltipRow({ color, label, value, bold }: { color?: string; label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {color ? <span aria-hidden className="size-2 rounded-sm" style={{ background: color }} /> : null}
        {label}
      </span>
      <span className={cn("tabular-nums", bold && "font-semibold")}>{value}</span>
    </div>
  );
}

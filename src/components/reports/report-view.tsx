import { IncomeSpendingChart } from "@/components/charts/income-spending-chart";
import { CategoryDonut } from "@/components/charts/category-donut";
import { StatCard } from "@/components/common/stat-card";
import { ReportTable } from "@/components/reports/report-table";
import { formatPeso } from "@/lib/money";
import type { Report } from "@/lib/finance/reports";

export function ReportView({ report }: { report: Report }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {report.summary.map((s) => (
          <StatCard
            key={s.label}
            label={s.label}
            value={s.centavos !== undefined ? formatPeso(s.centavos) : (s.text ?? "")}
            tone={s.tone ?? "neutral"}
          />
        ))}
      </div>

      {report.notes.map((n) => (
        <p key={n} className="rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground">
          {n}
        </p>
      ))}

      {report.chart?.kind === "months" ? (
        <IncomeSpendingChart points={report.chart.points} title="Month by month" />
      ) : report.chart?.kind === "categories" ? (
        <CategoryDonut title={report.chart.title} slices={report.chart.slices} />
      ) : null}

      <ReportTable columns={report.columns} rows={report.rows} totalRow={report.totalRow} />
    </div>
  );
}

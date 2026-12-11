import Link from "next/link";
import { Download } from "lucide-react";
import { requirePermission } from "@/lib/auth/dal";
import { listFamilyMembers } from "@/lib/data/family-members";
import { runReport } from "@/lib/data/reports";
import { todayLocal } from "@/lib/finance/dates";
import { parseReportParams, presets, reportQuery } from "@/lib/finance/report-params";
import { PageHeader } from "@/components/common/page-header";
import { ReportFilters } from "@/components/reports/report-filters";
import { ReportView } from "@/components/reports/report-view";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Reports · Diaz Finance" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission("reports:read");
  const today = todayLocal();
  const params = parseReportParams(await searchParams, today);
  const [report, members] = await Promise.all([runReport(params, today), listFamilyMembers()]);
  const showPresets = params.report !== "annual" && params.report !== "bills-unpaid";

  return (
    <>
      <PageHeader
        title="Reports"
        description="Choose a report and a period, then read it here or download it as a spreadsheet."
        actions={
          <Button render={<a href={`/reports/export?${reportQuery(params)}`} download />} nativeButton={false} variant="outline">
            <Download aria-hidden /> Download CSV
          </Button>
        }
      />

      <ReportFilters
        key={reportQuery(params)}
        report={params.report}
        from={params.from}
        to={params.to}
        year={params.year}
        memberId={params.memberId}
        members={members.map((m) => ({ id: m.id, name: m.fullName }))}
      />

      {showPresets ? (
        <ul className="mb-5 flex flex-wrap gap-1.5" aria-label="Quick periods">
          {presets(today).map((p) => {
            const active = p.from === params.from && p.to === params.to;
            return (
              <li key={p.label}>
                <Link
                  href={`/reports?${reportQuery({ ...params, from: p.from, to: p.to })}`}
                  aria-current={active ? "true" : undefined}
                  className={`grid h-10 place-items-center rounded-full border px-4 text-sm font-medium transition-colors sm:h-8 sm:px-3 ${
                    active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}

      <h2 className="mb-1 text-xl font-semibold">{report.title}</h2>
      <p className="mb-4 text-sm text-muted-foreground">{report.subtitle}</p>
      <ReportView report={report} />
    </>
  );
}

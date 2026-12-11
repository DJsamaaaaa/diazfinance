import { getSessionUser } from "@/lib/auth/dal";
import { roleHas } from "@/lib/auth/roles";
import { runReport } from "@/lib/data/reports";
import { toCsv } from "@/lib/finance/csv";
import { todayLocal } from "@/lib/finance/dates";
import { parseReportParams } from "@/lib/finance/report-params";
import { reportCsvRows } from "@/lib/finance/reports";

export const dynamic = "force-dynamic";

/** CSV download of exactly what the Reports page shows for the same query string. */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.mustChangePassword) return new Response("Please sign in.", { status: 401 });
  if (!roleHas(user.role, "reports:read")) return new Response("Not allowed.", { status: 403 });

  const today = todayLocal();
  const params = parseReportParams(Object.fromEntries(new URL(request.url).searchParams), today);
  const report = await runReport(params, today);
  const { headers, rows } = reportCsvRows(report);

  // BOM so Excel reads names as UTF-8.
  const body = "\uFEFF" + toCsv(headers, rows);
  const span = report.id === "annual" ? String(params.year) : `${params.from}_to_${params.to}`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="diaz-finance-${report.id}-${span}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

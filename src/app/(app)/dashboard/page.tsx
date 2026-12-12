import { requireUser } from "@/lib/auth/dal";
import { getLoanSummary } from "@/lib/data/requests";
import { getDashboard, type DashboardView as View } from "@/lib/data/dashboard";
import { parseMonthParam, parseYearParam, todayLocal } from "@/lib/finance/dates";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export const metadata = { title: "Dashboard · Diaz Finance" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string; year?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayLocal();
  const view: View =
    sp.view === "year"
      ? { kind: "year", year: parseYearParam(sp.year) }
      : { kind: "month", month: parseMonthParam(sp.month) };
  const [data, loans] = await Promise.all([getDashboard(view, today), getLoanSummary(user, today)]);
  return <DashboardView data={data} today={today} loans={loans} />;
}

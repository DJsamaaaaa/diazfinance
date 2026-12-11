import { requireUser } from "@/lib/auth/dal";
import { getDashboard, type DashboardView as View } from "@/lib/data/dashboard";
import { parseMonthParam, parseYearParam, todayLocal } from "@/lib/finance/dates";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export const metadata = { title: "Dashboard · Diaz Finance" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string; year?: string }>;
}) {
  await requireUser();
  const sp = await searchParams;
  const today = todayLocal();
  const view: View =
    sp.view === "year"
      ? { kind: "year", year: parseYearParam(sp.year) }
      : { kind: "month", month: parseMonthParam(sp.month) };
  const data = await getDashboard(view, today);
  return <DashboardView data={data} today={today} />;
}

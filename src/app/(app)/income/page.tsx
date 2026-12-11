import { requireUser } from "@/lib/auth/dal";
import { listFamilyMembers } from "@/lib/data/family-members";
import { listIncome } from "@/lib/data/income";
import { monthRange, parseMonthParam, todayLocal } from "@/lib/finance/dates";
import { MonthNav } from "@/components/common/month-nav";
import { IncomeManager } from "@/components/transactions/income-manager";

export const metadata = { title: "Income · Diaz Finance" };

export default async function IncomePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const month = parseMonthParam((await searchParams).month);
  const [records, members] = await Promise.all([listIncome(monthRange(month)), listFamilyMembers()]);

  return (
    <IncomeManager
      month={month}
      records={records}
      members={members.map((m) => ({ id: m.id, name: m.fullName, active: m.status === "active" }))}
      today={todayLocal()}
      isAdmin={user.role === "admin"}
      currentUid={user.uid}
      myMemberId={user.familyMemberId}
      nav={<MonthNav month={month} />}
    />
  );
}

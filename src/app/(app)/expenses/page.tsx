import { requireUser } from "@/lib/auth/dal";
import { listExpenses } from "@/lib/data/expenses";
import { listFamilyMembers } from "@/lib/data/family-members";
import { monthRange, parseMonthParam, todayLocal } from "@/lib/finance/dates";
import { MonthNav } from "@/components/common/month-nav";
import { ExpenseManager } from "@/components/transactions/expense-manager";

export const metadata = { title: "Expenses · Diaz Finance" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const month = parseMonthParam((await searchParams).month);
  const [records, members] = await Promise.all([listExpenses(monthRange(month)), listFamilyMembers()]);

  return (
    <ExpenseManager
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

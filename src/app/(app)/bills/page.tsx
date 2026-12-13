import { requireUser } from "@/lib/auth/dal";
import { roleHas } from "@/lib/auth/roles";
import { listBillRequests, listPaymentRequests } from "@/lib/data/bill-requests";
import { listBills, listInstancesForMonth, listPaymentsInRange } from "@/lib/data/bills";
import { listFamilyMembers } from "@/lib/data/family-members";
import { sum } from "@/lib/finance/calc";
import { monthRange, parseMonthParam, todayLocal } from "@/lib/finance/dates";
import { MonthNav } from "@/components/common/month-nav";
import { BillsManager } from "@/components/bills/bills-manager";

export const metadata = { title: "Bills · Diaz Finance" };

export default async function BillsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const month = parseMonthParam((await searchParams).month);
  const [instances, bills, payments, members, submitted, submittedPayments] = await Promise.all([
    listInstancesForMonth(month),
    listBills(),
    listPaymentsInRange(monthRange(month)),
    listFamilyMembers(),
    listBillRequests(user),
    listPaymentRequests(user),
  ]);

  return (
    <BillsManager
      month={month}
      instances={instances}
      bills={bills}
      submitted={submitted}
      submittedPayments={submittedPayments}
      paidThisMonth={sum(payments.map((p) => p.amount))}
      members={members.map((m) => ({ id: m.id, name: m.fullName }))}
      today={todayLocal()}
      canManage={roleHas(user.role, "bills:manage")}
      nav={<MonthNav month={month} />}
    />
  );
}

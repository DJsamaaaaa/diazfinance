import { requireUser } from "@/lib/auth/dal";
import { roleHas } from "@/lib/auth/roles";
import { listGoals, listSavingsTransactions } from "@/lib/data/savings";
import { todayLocal } from "@/lib/finance/dates";
import { SavingsManager } from "@/components/savings/savings-manager";

export const metadata = { title: "Savings · Diaz Finance" };

export default async function SavingsPage() {
  const user = await requireUser();
  const [goals, transactions] = await Promise.all([listGoals(), listSavingsTransactions()]);
  return (
    <SavingsManager
      goals={goals}
      transactions={transactions}
      today={todayLocal()}
      canManage={roleHas(user.role, "savings:manage")}
    />
  );
}

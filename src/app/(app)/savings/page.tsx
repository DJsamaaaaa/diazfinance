import { requireUser } from "@/lib/auth/dal";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata = { title: "Savings · Diaz Finance" };

export default async function Page() {
  await requireUser();
  return <ComingSoon title="Savings" phase={4} note="Savings goals arrive in Phase 4." />;
}

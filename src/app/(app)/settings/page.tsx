import { requirePermission } from "@/lib/auth/dal";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata = { title: "Settings · Diaz Finance" };

export default async function Page() {
  await requirePermission("settings:manage");
  return <ComingSoon title="Settings" phase={4} note="Opening balance and system settings arrive in Phase 4." />;
}

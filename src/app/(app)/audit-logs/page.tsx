import { requirePermission } from "@/lib/auth/dal";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata = { title: "Audit logs · Diaz Finance" };

export default async function Page() {
  await requirePermission("audit:read");
  return (
    <ComingSoon
      title="Audit logs"
      phase={4}
      note="The viewer arrives in Phase 4. Account and family-member changes are already being recorded."
    />
  );
}

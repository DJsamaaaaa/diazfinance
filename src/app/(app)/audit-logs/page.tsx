import { requirePermission } from "@/lib/auth/dal";
import { listUsers } from "@/lib/data/accounts";
import { listAudit } from "@/lib/data/audit";
import { isAuditModule } from "@/lib/audit-modules";
import { isValidDate } from "@/lib/finance/dates";
import { AuditLogView } from "@/components/audit/audit-log-view";

export const metadata = { title: "Audit logs · Diaz Finance" };

type Params = { user?: string; module?: string; from?: string; to?: string; before?: string };

export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<Params> }) {
  // Server-side gate: members are redirected away even if they type the URL.
  await requirePermission("audit:read");
  const sp = await searchParams;

  const users = await listUsers();
  const userId = sp.user && (sp.user === "system" || users.some((u) => u.uid === sp.user)) ? sp.user : undefined;
  const area = sp.module && isAuditModule(sp.module) ? sp.module : undefined;
  const from = sp.from && isValidDate(sp.from) ? sp.from : undefined;
  const to = sp.to && isValidDate(sp.to) ? sp.to : undefined;

  const { entries, nextBefore } = await listAudit({ userId, module: area, from, to, before: sp.before });

  return (
    <AuditLogView
      entries={entries}
      nextBefore={nextBefore}
      people={[
        ...users.map((u) => ({ value: u.uid, label: u.fullName })),
        { value: "system", label: "System setup" },
      ]}
      filters={{ user: userId ?? "", module: area ?? "", from: from ?? "", to: to ?? "" }}
      isFirstPage={!sp.before}
    />
  );
}

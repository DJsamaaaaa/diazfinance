import { requireUser } from "@/lib/auth/dal";
import { roleHas } from "@/lib/auth/roles";
import { listAskableMembers, listRequestsFor } from "@/lib/data/requests";
import { todayLocal } from "@/lib/finance/dates";
import { RequestsManager } from "@/components/requests/requests-manager";

export const metadata = { title: "Requests · Diaz Finance" };

export default async function RequestsPage() {
  const user = await requireUser();
  // Members see only the requests they sent or received; the administrator sees all of them.
  const [requests, askable] = await Promise.all([listRequestsFor(user), listAskableMembers(user)]);
  return (
    <RequestsManager
      requests={requests}
      askable={askable}
      memberId={user.familyMemberId}
      isAdmin={roleHas(user.role, "requests:readAll")}
      today={todayLocal()}
    />
  );
}

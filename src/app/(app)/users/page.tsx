import { requirePermission } from "@/lib/auth/dal";
import { listUsers } from "@/lib/data/accounts";
import { listFamilyMembers } from "@/lib/data/family-members";
import { UsersManager } from "@/components/users/users-manager";

export const metadata = { title: "User management · Diaz Finance" };

export default async function UsersPage() {
  // Server-side gate: members are redirected away even if they type the URL.
  const admin = await requirePermission("users:manage");
  const [users, members] = await Promise.all([listUsers(), listFamilyMembers()]);
  return <UsersManager users={users} members={members} currentUid={admin.uid} />;
}

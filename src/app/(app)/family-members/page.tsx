import { requireUser } from "@/lib/auth/dal";
import { roleHas } from "@/lib/auth/roles";
import { listFamilyMembers } from "@/lib/data/family-members";
import { FamilyMembersManager } from "@/components/family/family-members-manager";

export const metadata = { title: "Family members · Diaz Finance" };

export default async function FamilyMembersPage() {
  const user = await requireUser();
  const members = await listFamilyMembers();
  return (
    <FamilyMembersManager members={members} canManage={roleHas(user.role, "familyMembers:manage")} />
  );
}

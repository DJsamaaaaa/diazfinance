import Link from "next/link";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/common/status-badge";
import type { SessionUser } from "@/types/models";

export function UserMenu({ user }: { user: SessionUser }) {
  return (
    <div className="flex items-center gap-3">
      <Link href="/account" className="hidden text-right leading-tight sm:block">
        <span className="block text-sm font-semibold">{user.fullName}</span>
        <span className="block text-xs text-muted-foreground">@{user.username}</span>
      </Link>
      <RoleBadge role={user.role} />
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          <LogOut aria-hidden />
          Sign out
        </Button>
      </form>
    </div>
  );
}

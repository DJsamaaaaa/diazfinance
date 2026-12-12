import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { navFor } from "@/lib/auth/roles";
import { Brand } from "@/components/layout/brand";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { BottomNav } from "@/components/layout/bottom-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { Initials } from "@/components/common/initials";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getSettings } from "@/lib/data/settings";
import { getAttentionCountFor } from "@/lib/data/notifications";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Every page in this group requires a verified, active, password-settled user.
  const user = await requireUser();
  const items = navFor(user.role).map(({ href, label, icon }) => ({ href, label, icon }));
  const [settings, attention] = await Promise.all([getSettings(), getAttentionCountFor(user)]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-sidebar p-4 lg:flex">
        <div className="px-2 pt-1">
          <Brand />
          <p className="mt-1.5 truncate text-xs text-muted-foreground">{settings.workspaceName}</p>
        </div>
        <SidebarNav items={items} />
      </aside>
      <div className="min-w-0">
        {/* Phone header: brand + profile. Navigation lives in the bottom bar. */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/95 px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 lg:hidden">
          <Brand />
          <div className="flex items-center gap-1">
            <NotificationBell count={attention} />
            <Link href="/account" aria-label="My account" className="rounded-full">
              <Initials name={user.fullName} />
            </Link>
          </div>
        </header>
        <header className="sticky top-0 z-30 hidden items-center justify-end gap-2 border-b bg-background/95 px-8 py-3 lg:flex">
          <NotificationBell count={attention} />
          <UserMenu user={user} />
        </header>
        <main className="mx-auto w-full max-w-6xl p-4 pb-28 lg:p-8 lg:pb-8">{children}</main>
      </div>
      <BottomNav
        items={items}
        user={{
          fullName: user.fullName,
          roleLabel: user.role === "admin" ? "Administrator" : "Family Member",
        }}
      />
    </div>
  );
}

import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { navFor } from "@/lib/auth/roles";
import { Brand } from "@/components/layout/brand";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { BottomNav } from "@/components/layout/bottom-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { Initials } from "@/components/common/initials";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Every page in this group requires a verified, active, password-settled user.
  const user = await requireUser();
  const items = navFor(user.role).map(({ href, label, icon }) => ({ href, label, icon }));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-sidebar p-4 lg:flex">
        <div className="px-2 pt-1">
          <Brand />
        </div>
        <SidebarNav items={items} />
      </aside>
      <div className="min-w-0">
        {/* Phone header: brand + profile. Navigation lives in the bottom bar. */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/95 px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 lg:hidden">
          <Brand />
          <Link href="/account" aria-label="My account" className="rounded-full">
            <Initials name={user.fullName} />
          </Link>
        </header>
        <header className="sticky top-0 z-30 hidden items-center justify-end border-b bg-background/95 px-8 py-3 lg:flex">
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

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Ellipsis, LayoutDashboard, LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { ICONS, type NavLink } from "@/components/layout/sidebar-nav";
import { Initials } from "@/components/common/initials";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const PRIMARY_COUNT = 4;

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Phone navigation: four everyday destinations in thumb reach, everything else behind "More". */
export function BottomNav({
  items,
  user,
}: {
  items: NavLink[];
  user: { fullName: string; roleLabel: string };
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const primary = items.slice(0, PRIMARY_COUNT);
  const more = items.slice(PRIMARY_COUNT);
  if (!items.some((i) => i.href === "/account")) {
    more.push({ href: "/account", label: "My Account", icon: "UserRound" });
  }
  const moreActive = more.some((i) => isActive(pathname, i.href));

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {primary.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="group flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-xs font-medium max-[380px]:text-[11px]"
                >
                  <span
                    className={cn(
                      "grid h-8 w-14 place-items-center rounded-full transition-colors duration-150 group-active:bg-sidebar-accent/70",
                      active && "bg-sidebar-accent",
                    )}
                  >
                    <Icon
                      className={cn("size-5", active ? "text-primary" : "text-sidebar-foreground/70")}
                      aria-hidden
                    />
                  </span>
                  <span className={active ? "text-foreground" : "text-sidebar-foreground/70"}>
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-haspopup="dialog"
              aria-label="More"
              className="group flex min-h-16 w-full flex-col items-center justify-center gap-1 px-0.5 text-xs font-medium max-[380px]:text-[11px]"
            >
              <span
                className={cn(
                  "grid h-8 w-14 place-items-center rounded-full transition-colors duration-150 group-active:bg-sidebar-accent/70",
                  moreActive && "bg-sidebar-accent",
                )}
              >
                <Ellipsis
                  className={cn("size-5", moreActive ? "text-primary" : "text-sidebar-foreground/70")}
                  aria-hidden
                />
              </span>
              <span className={moreActive ? "text-foreground" : "text-sidebar-foreground/70"}>More</span>
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[88dvh] gap-0 overflow-y-auto rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center gap-3 p-4 pr-14">
            <Initials name={user.fullName} className="size-11" />
            <div className="min-w-0">
              <SheetTitle className="truncate text-base font-semibold">{user.fullName}</SheetTitle>
              <SheetDescription className="text-sm">{user.roleLabel}</SheetDescription>
            </div>
          </div>
          <ul className="grid grid-cols-3 gap-2 px-4">
            {more.map((item) => {
              const Icon = ICONS[item.icon] ?? LayoutDashboard;
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border bg-card p-2 text-center text-sm font-medium transition-colors active:bg-sidebar-accent",
                      active && "border-primary/50 bg-sidebar-accent",
                    )}
                  >
                    <Icon className={cn("size-6", active ? "text-primary" : "text-muted-foreground")} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <form action={logoutAction} className="px-4 pt-4">
            <Button type="submit" variant="outline" className="w-full">
              <LogOut aria-hidden />
              Sign out
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}

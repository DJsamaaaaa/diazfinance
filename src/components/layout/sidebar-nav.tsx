"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  HandCoins,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  ScrollText,
  Settings,
  TrendingUp,
  UserCog,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  TrendingUp,
  Receipt,
  CalendarClock,
  PiggyBank,
  HandCoins,
  Users,
  UserCog,
  BarChart3,
  ScrollText,
  Settings,
  UserRound,
};

export type NavLink = { href: string; label: string; icon: string };

export function SidebarNav({ items, onNavigate }: { items: NavLink[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="grid gap-0.5">
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? LayoutDashboard;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors duration-150 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent",
            )}
          >
            <Icon className={cn("size-4 shrink-0 transition-colors", active ? "text-primary" : "text-sidebar-foreground/60 group-hover:text-primary")} aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

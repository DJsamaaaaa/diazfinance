// Roles and permissions. Pure data + functions so they can be unit-tested and
// shared by server code and (read-only) UI. UI checks only hide controls; the
// server re-checks every permission before acting.

export const ROLES = ["admin", "member"] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | "users:manage"
  | "familyMembers:manage"
  | "familyMembers:read"
  | "audit:read"
  | "settings:manage"
  | "transactions:manageAll"
  | "transactions:manageOwn"
  | "bills:manage"
  | "bills:request"
  | "savings:manage"
  | "reports:read"
  | "finances:read"
  | "requests:use"
  | "requests:readAll";

const PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  admin: new Set<Permission>([
    "users:manage",
    "familyMembers:manage",
    "familyMembers:read",
    "audit:read",
    "settings:manage",
    "transactions:manageAll",
    "transactions:manageOwn",
    "bills:manage",
    "bills:request",
    "savings:manage",
    "reports:read",
    "finances:read",
    "requests:use",
    "requests:readAll",
  ]),
  member: new Set<Permission>([
    "familyMembers:read",
    "transactions:manageOwn",
    "bills:request",
    "reports:read",
    "finances:read",
    "requests:use",
  ]),
};

export function roleHas(role: Role, permission: Permission): boolean {
  return PERMISSIONS[role].has(permission);
}

export type NavItem = {
  href: string;
  label: string;
  icon: string; // lucide icon name, resolved in the client sidebar
  permission?: Permission;
  adminOnly?: boolean;
  memberOnly?: boolean;
};

// Order follows the spec's sidebars. "My Account" is the member-facing page;
// admins reach theirs from the user menu and Settings.
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/income", label: "Income", icon: "TrendingUp" },
  { href: "/expenses", label: "Expenses", icon: "Receipt" },
  { href: "/bills", label: "Bills", icon: "CalendarClock" },
  { href: "/savings", label: "Savings", icon: "PiggyBank" },
  { href: "/requests", label: "Requests", icon: "HandCoins" },
  { href: "/family-members", label: "Family Members", icon: "Users" },
  { href: "/users", label: "User Management", icon: "UserCog", permission: "users:manage" },
  { href: "/reports", label: "Reports", icon: "BarChart3" },
  { href: "/audit-logs", label: "Audit Logs", icon: "ScrollText", permission: "audit:read" },
  { href: "/settings", label: "Settings", icon: "Settings", permission: "settings:manage" },
  { href: "/account", label: "My Account", icon: "UserRound", memberOnly: true },
];

export function navFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => {
    if (item.memberOnly && role !== "member") return false;
    if (item.adminOnly && role !== "admin") return false;
    return item.permission ? roleHas(role, item.permission) : true;
  });
}

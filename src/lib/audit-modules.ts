// The areas of the app that write audit entries, with the labels the viewer shows.
export const AUDIT_MODULES = [
  { value: "auth", label: "Sign-in & password" },
  { value: "users", label: "User accounts" },
  { value: "familyMembers", label: "Family members" },
  { value: "income", label: "Income" },
  { value: "expenses", label: "Expenses" },
  { value: "bills", label: "Bills" },
  { value: "savings", label: "Savings" },
  { value: "requests", label: "Member requests" },
  { value: "settings", label: "Settings" },
] as const;

export type AuditModule = (typeof AUDIT_MODULES)[number]["value"];

export const auditModuleLabel = (value: string) =>
  AUDIT_MODULES.find((m) => m.value === value)?.label ?? value;

export const isAuditModule = (value: string): value is AuditModule => AUDIT_MODULES.some((m) => m.value === value);

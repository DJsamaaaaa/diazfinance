// Fixed category lists (a family's categories rarely change, and constants avoid
// a Firestore read on every page). Values are stable keys stored on records.

export type Option<T extends string = string> = { value: T; label: string };

export const INCOME_CATEGORIES = [
  { value: "salary", label: "Salary" },
  { value: "business", label: "Business" },
  { value: "freelance", label: "Freelance" },
  { value: "allowance", label: "Allowance" },
  { value: "bonus", label: "Bonus" },
  { value: "other", label: "Other income" },
] as const satisfies readonly Option[];

export const EXPENSE_CATEGORIES = [
  { value: "groceries", label: "Groceries" },
  { value: "food", label: "Food" },
  { value: "transportation", label: "Transportation" },
  { value: "healthcare", label: "Healthcare" },
  { value: "education", label: "Education" },
  { value: "household", label: "Household supplies" },
  { value: "entertainment", label: "Entertainment" },
  { value: "personal", label: "Personal expenses" },
  { value: "other", label: "Other expenses" },
] as const satisfies readonly Option[];

export const BILL_CATEGORIES = [
  { value: "electricity", label: "Electricity" },
  { value: "water", label: "Water" },
  { value: "internet", label: "Internet" },
  { value: "rent", label: "Rent" },
  { value: "loans", label: "Loans" },
  { value: "insurance", label: "Insurance" },
  { value: "subscriptions", label: "Subscriptions" },
  { value: "other", label: "Other bills" },
] as const satisfies readonly Option[];

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "gcash", label: "GCash" },
  { value: "maya", label: "Maya" },
  { value: "bank", label: "Bank transfer" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
] as const satisfies readonly Option[];

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number]["value"];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["value"];
export type BillCategory = (typeof BILL_CATEGORIES)[number]["value"];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];

export const values = <T extends string>(opts: readonly Option<T>[]) =>
  opts.map((o) => o.value) as [T, ...T[]];

export function labelOf(opts: readonly Option[], value: string): string {
  return opts.find((o) => o.value === value)?.label ?? value;
}

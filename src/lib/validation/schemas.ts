import { z } from "zod";
import { parsePesoToCentavos } from "@/lib/money";
import { isValidDate, todayLocal } from "@/lib/finance/dates";
import {
  BILL_CATEGORIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  values,
} from "@/lib/finance/categories";

const text = (label: string, max = 120) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, "Username must be 3–30 characters: letters, numbers, dot, dash or underscore");

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password is too long")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password must include a letter and a number");

export const roleSchema = z.enum(["admin", "member"]);
export const statusSchema = z.enum(["active", "inactive"]);

const optionalId = z
  .string()
  .trim()
  .transform((v) => (v === "" || v === "none" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const createAccountSchema = z.object({
  fullName: text("Full name"),
  username: usernameSchema,
  email: emailSchema,
  role: roleSchema,
  status: statusSchema.default("active"),
  familyMemberId: optionalId,
  // Empty => the server generates a temporary password.
  password: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(passwordSchema.optional()),
});

export const updateAccountSchema = z.object({
  uid: text("User", 128),
  fullName: text("Full name"),
  email: emailSchema,
  role: roleSchema,
  familyMemberId: optionalId,
});

export const resetPasswordSchema = z.object({
  uid: text("User", 128),
  password: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(passwordSchema.optional()),
});

export const loginSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(1, "Enter your username or email").max(254),
  password: z.string().min(1, "Enter your password").max(128),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(128),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "New password must be different from the current one",
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const familyMemberSchema = z.object({
  fullName: text("Full name"),
  relationship: text("Relationship", 60),
  phone: z.string().trim().max(40).default(""),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email address")
    .default(""),
  status: statusSchema.default("active"),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type FamilyMemberInput = z.infer<typeof familyMemberSchema>;

// ---- Phase 2: income, expenses, bills ----------------------------------------


/** Peso text ("1,234.50") -> integer centavos, strictly greater than zero. */
export const amountSchema = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .transform((v, ctx) => {
    const centavos = parsePesoToCentavos(v);
    if (centavos === null || centavos <= 0) {
      ctx.addIssue({ code: "custom", message: "Enter an amount above ₱0 with at most 2 decimals" });
      return z.NEVER;
    }
    return centavos;
  });

const dateString = z
  .string()
  .trim()
  .refine(isValidDate, "Enter a valid date");

/** Actual transactions (money received/spent/paid) cannot be dated in the future. */
const pastOrTodayDate = dateString.refine((v) => v <= todayLocal(), "Date cannot be in the future");

const idField = (label: string) => z.string().trim().min(1, `Select ${label}`).max(128);
const description = z.string().trim().max(300, "Keep it under 300 characters").default("");

export const incomeSchema = z.object({
  familyMemberId: idField("a family member"),
  category: z.enum(values(INCOME_CATEGORIES)),
  amount: amountSchema,
  date: pastOrTodayDate,
  description,
});

export const expenseSchema = z.object({
  name: text("Expense name", 100),
  category: z.enum(values(EXPENSE_CATEGORIES)),
  amount: amountSchema,
  date: pastOrTodayDate,
  paidBy: idField("who paid"),
  description,
});

const billBase = {
  name: text("Bill name", 100),
  category: z.enum(values(BILL_CATEGORIES)),
  expectedAmount: amountSchema,
  assignedMemberId: optionalId,
  description,
};

export const billCreateSchema = z.object({
  ...billBase,
  recurrence: z.enum(["monthly", "once"]),
  /** First due date for monthly bills (its day becomes the due day); the due date for one-time bills. */
  dueDate: dateString,
});

export const billUpdateSchema = z.object({
  ...billBase,
  // Monthly bills edit the due day; one-time bills edit the date. The data layer
  // reads whichever applies to the stored recurrence.
  dueDay: z.coerce.number().int().min(1).max(31).optional(),
  dueDate: dateString.optional(),
});

export const billPaymentSchema = z.object({
  instanceId: idField("a bill"),
  amount: amountSchema,
  paymentDate: pastOrTodayDate,
  method: z.enum(values(PAYMENT_METHODS)),
  referenceNumber: z.string().trim().max(60, "Reference is too long").default(""),
  notes: description,
});

export type IncomeInput = z.infer<typeof incomeSchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
export type BillCreateInput = z.infer<typeof billCreateSchema>;
export type BillUpdateInput = z.infer<typeof billUpdateSchema>;
export type BillPaymentInput = z.infer<typeof billPaymentSchema>;

// ---- Phase 4: settings and savings ---------------------------------------------

/** Peso text -> integer centavos, zero allowed (an opening balance may be nothing). */
const amountOrZeroSchema = z
  .string()
  .trim()
  .min(1, "Enter an amount, or 0")
  .transform((v, ctx) => {
    const centavos = parsePesoToCentavos(v);
    if (centavos === null) {
      ctx.addIssue({ code: "custom", message: "Enter an amount with at most 2 decimals" });
      return z.NEVER;
    }
    return centavos;
  });

/** A calendar date, or blank meaning "none". */
const optionalDate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || isValidDate(v), "Enter a valid date");

export const settingsSchema = z.object({
  workspaceName: text("Workspace name", 60),
  openingBalance: amountOrZeroSchema,
  openingBalanceDate: optionalDate.refine((v) => v === null || v <= todayLocal(), "Date cannot be in the future"),
});

export const savingsGoalSchema = z.object({
  name: text("Goal name", 80),
  targetAmount: amountSchema,
  targetDate: optionalDate,
  notes: description,
});

export const savingsMoveSchema = z.object({
  goalId: idField("a goal"),
  type: z.enum(["deposit", "withdrawal"]),
  amount: amountSchema,
  date: pastOrTodayDate,
  note: description,
});

export type SettingsInput = z.infer<typeof settingsSchema>;
export type SavingsGoalInput = z.infer<typeof savingsGoalSchema>;
export type SavingsMoveInput = z.infer<typeof savingsMoveSchema>;

// ---- Member requests -------------------------------------------------------------

export const requestCreateSchema = z.object({
  receiverMemberId: idField("who to ask"),
  kind: z.enum(["need", "loan"]),
  amount: amountSchema,
  reason: text("Reason", 300),
});

export const requestRespondSchema = z.object({
  id: idField("a request"),
  decision: z.enum(["accept", "deny"]),
  /** Loans only. Required (by the data layer) when accepting a request that must be paid back. */
  repaymentDate: optionalDate.refine((v) => v === null || v >= todayLocal(), "Pick today or a later date"),
  note: description,
});

export const repaymentSchema = z.object({
  requestId: idField("a request"),
  amount: amountSchema,
  date: pastOrTodayDate,
  note: description,
});

export type RequestCreateInput = z.infer<typeof requestCreateSchema>;
export type RequestRespondInput = z.infer<typeof requestRespondSchema>;
export type RepaymentInput = z.infer<typeof repaymentSchema>;

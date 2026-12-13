import { beforeAll, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { submitPaymentRequest } from "@/lib/data/bill-requests";
import { balanceThrough } from "@/lib/data/balance";
import { createBill, listUnsettledInstances, recordPayment } from "@/lib/data/bills";
import { createExpense, updateExpense } from "@/lib/data/expenses";
import { createFamilyMember } from "@/lib/data/family-members";
import { createGoal, recordSavingsMove } from "@/lib/data/savings";
import type { Actor } from "@/lib/finance/access";
import { todayLocal } from "@/lib/finance/dates";
import {
  billCreateSchema,
  billPaymentSchema,
  expenseSchema,
  savingsGoalSchema,
  savingsMoveSchema,
} from "@/lib/validation/schemas";
import { fundTestFamily } from "./fund";

process.env.FAMILY_ID = `funds-${Date.now()}`;

const today = todayLocal();
const admin: Actor = { uid: "u-admin", fullName: "Admin", role: "admin", familyMemberId: null };
let memberId = "";

beforeAll(async () => {
  await fundTestFamily(32_000); // ₱320
  memberId = await createFamilyMember(
    { uid: "system", fullName: "System" },
    { fullName: "Mom", relationship: "Mother", phone: "", email: "", status: "active" },
  );
});

const expense = (amount: string) =>
  expenseSchema.parse({ name: "Food", category: "food", amount, date: today, paidBy: memberId, description: "" });
const notEnough = (p: Promise<unknown>) =>
  expect(p).rejects.toSatisfy((e) => e instanceof AppError && /Not enough balance/.test(e.message));

describe("spending more than the available balance", () => {
  let expenseId = "";

  it("refuses an expense that is too big, and allows one that fits", async () => {
    await notEnough(createExpense(admin, expense("320.01")));
    expect(await balanceThrough(today)).toBe(32_000);
    expenseId = await createExpense(admin, expense("20"));
    expect(await balanceThrough(today)).toBe(30_000);
  });
  it("editing an expense only needs the extra amount", async () => {
    await notEnough(updateExpense(admin, expenseId, expense("321")));
    await updateExpense(admin, expenseId, expense("120"));
    expect(await balanceThrough(today)).toBe(20_000);
  });
  it("two expenses at the same moment cannot both use the same money", async () => {
    const results = await Promise.allSettled([createExpense(admin, expense("150")), createExpense(admin, expense("150"))]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await balanceThrough(today)).toBe(5_000);
  });
  it("applies to bill payments, member payments and savings deposits", async () => {
    await createBill(
      admin,
      billCreateSchema.parse({
        name: "Water", category: "water", expectedAmount: "100", recurrence: "once",
        dueDate: today, assignedMemberId: "", description: "",
      }),
    );
    const [bill] = await listUnsettledInstances();
    const pay = (amount: string) =>
      billPaymentSchema.parse({ instanceId: bill.id, amount, paymentDate: today, method: "cash", referenceNumber: "", notes: "" });
    await notEnough(recordPayment(admin, pay("100")));
    await notEnough(submitPaymentRequest({ ...admin, uid: "u-jeanie", role: "member" }, pay("100")));

    const goalId = await createGoal(admin, savingsGoalSchema.parse({ name: "Trip", targetAmount: "1000", targetDate: "", notes: "" }));
    const deposit = (amount: string) => savingsMoveSchema.parse({ goalId, type: "deposit", amount, date: today, note: "" });
    await notEnough(recordSavingsMove(admin, deposit("51")));
    await recordPayment(admin, pay("50"));
    expect(await balanceThrough(today)).toBe(0);
    await notEnough(recordSavingsMove(admin, deposit("1")));
  });
});

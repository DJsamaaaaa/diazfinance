"use server";

import { revalidatePath } from "next/cache";
import {
  createBill,
  deleteBill,
  generateInstancesForMonth,
  listPaymentsForInstance,
  recordPayment,
  setBillActive,
  updateBill,
  voidPayment,
} from "@/lib/data/bills";
import { authorizeAction } from "@/lib/auth/dal";
import { isValidMonth } from "@/lib/finance/dates";
import { billCreateSchema, billPaymentSchema, billUpdateSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";
import type { BillPaymentRecord } from "@/types/models";

// Members can see bills and their status; every change below needs "bills:manage".

function refresh() {
  revalidatePath("/bills");
}

export async function createBillAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    const parsed = billCreateSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await createBill(admin, parsed.data);
    refresh();
    return { ok: true, message: `${parsed.data.name} was added.` };
  }, formData);
}

export async function updateBillAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    const id = String(formData.get("id") ?? "");
    if (!id) return { ok: false, message: "Missing bill." };
    const parsed = billUpdateSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await updateBill(admin, id, parsed.data);
    refresh();
    return { ok: true, message: "Bill updated." };
  }, formData);
}

export async function setBillActiveAction(id: string, active: boolean): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    await setBillActive(admin, id, active);
    refresh();
    return { ok: true, message: active ? "Bill resumed." : "Bill paused. No new months will be generated." };
  });
}

export async function deleteBillAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    await deleteBill(admin, id);
    refresh();
    return { ok: true, message: "Bill deleted." };
  });
}

export async function generateBillsAction(month: string): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    if (!isValidMonth(month)) return { ok: false, message: "Choose a valid month." };
    const created = await generateInstancesForMonth(admin, month);
    refresh();
    return {
      ok: true,
      message:
        created === 0
          ? "Every recurring bill for this month already exists."
          : `Generated ${created} recurring bill${created === 1 ? "" : "s"}.`,
    };
  });
}

export async function recordPaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    const parsed = billPaymentSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await recordPayment(admin, parsed.data);
    refresh();
    return { ok: true, message: "Payment recorded." };
  }, formData);
}

export async function voidPaymentAction(paymentId: string): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    await voidPayment(admin, paymentId);
    refresh();
    return { ok: true, message: "Payment voided." };
  });
}

export async function getPaymentHistoryAction(
  instanceId: string,
): Promise<{ ok: true; payments: BillPaymentRecord[] } | { ok: false; message: string }> {
  try {
    await authorizeAction("finances:read");
    return { ok: true, payments: await listPaymentsForInstance(instanceId) };
  } catch {
    return { ok: false, message: "Could not load the payment history." };
  }
}

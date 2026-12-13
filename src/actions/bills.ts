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
import {
  approveBillRequest,
  approvePaymentRequest,
  cancelBillRequest,
  cancelPaymentRequest,
  rejectBillRequest,
  rejectPaymentRequest,
  submitBillRequest,
  submitPaymentRequest,
} from "@/lib/data/bill-requests";
import { roleHas } from "@/lib/auth/roles";
import { authorizeAction } from "@/lib/auth/dal";
import { isValidMonth } from "@/lib/finance/dates";
import { billCreateSchema, billPaymentSchema, billUpdateSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";
import type { BillPaymentRecord } from "@/types/models";

// Members can see bills, and submit new bills and payments, which wait for the administrator's approval.
// Every other change below needs "bills:manage".

function refresh() {
  revalidatePath("/bills");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
}

export async function createBillAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("bills:request");
    const parsed = billCreateSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    // Decided from the verified session, never from the form: only the administrator adds directly.
    if (!roleHas(user.role, "bills:manage")) {
      await submitBillRequest(user, parsed.data);
      refresh();
      return { ok: true, message: `${parsed.data.name} was sent to the administrator for approval.` };
    }
    await createBill(user, parsed.data);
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
    const user = await authorizeAction("bills:request");
    const parsed = billPaymentSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    if (!roleHas(user.role, "bills:manage")) {
      await submitPaymentRequest(user, parsed.data);
      refresh();
      return { ok: true, message: "Payment sent to the administrator for approval." };
    }
    await recordPayment(user, parsed.data);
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

export async function approveBillRequestAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    await approveBillRequest(admin, id);
    refresh();
    return { ok: true, message: "Bill approved and added." };
  });
}

export async function rejectBillRequestAction(id: string, note: string): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    await rejectBillRequest(admin, id, note);
    refresh();
    return { ok: true, message: "Bill rejected." };
  });
}

export async function cancelBillRequestAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("bills:request");
    await cancelBillRequest(user, id);
    refresh();
    return { ok: true, message: "Bill withdrawn." };
  });
}

export async function approvePaymentRequestAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    await approvePaymentRequest(admin, id);
    refresh();
    return { ok: true, message: "Payment approved." };
  });
}

export async function rejectPaymentRequestAction(id: string, note: string): Promise<ActionState> {
  return guarded(async () => {
    const admin = await authorizeAction("bills:manage");
    await rejectPaymentRequest(admin, id, note);
    refresh();
    return { ok: true, message: "Payment rejected." };
  });
}

export async function cancelPaymentRequestAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("bills:request");
    await cancelPaymentRequest(user, id);
    refresh();
    return { ok: true, message: "Payment withdrawn." };
  });
}

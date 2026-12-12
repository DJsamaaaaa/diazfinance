"use server";

import { revalidatePath } from "next/cache";
import {
  cancelRequest,
  createRequest,
  listRepayments,
  recordRepayment,
  respondToRequest,
  voidRepayment,
} from "@/lib/data/requests";
import { authorizeAction } from "@/lib/auth/dal";
import { repaymentSchema, requestCreateSchema, requestRespondSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";
import type { MemberRepaymentRecord } from "@/types/models";

// Member requests are between two family members. Every action re-authorizes here, and the data
// layer then checks WHO the person is (asker, asked, lender) from the verified session, never from
// anything the browser sends. The administrator can see everything but can only record or void
// repayments, never answer someone else's request.

const refresh = () => {
  revalidatePath("/requests");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
};

export async function createRequestAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("requests:use");
    const parsed = requestCreateSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await createRequest(user, parsed.data);
    refresh();
    return { ok: true, message: "Request sent." };
  }, formData);
}

export async function respondRequestAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("requests:use");
    const parsed = requestRespondSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await respondToRequest(user, parsed.data);
    refresh();
    return { ok: true, message: parsed.data.decision === "accept" ? "Request accepted." : "Request denied." };
  }, formData);
}

export async function cancelRequestAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("requests:use");
    await cancelRequest(user, id);
    refresh();
    return { ok: true, message: "Request cancelled." };
  });
}

export async function recordRepaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("requests:use");
    const parsed = repaymentSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await recordRepayment(user, parsed.data);
    refresh();
    return { ok: true, message: "Repayment recorded." };
  }, formData);
}

export async function voidRepaymentAction(id: string): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("requests:use");
    await voidRepayment(user, id);
    refresh();
    return { ok: true, message: "Repayment voided." };
  });
}

export async function getRepaymentsAction(
  requestId: string,
): Promise<{ ok: true; repayments: MemberRepaymentRecord[] } | { ok: false; message: string }> {
  try {
    const user = await authorizeAction("requests:use");
    return { ok: true, repayments: await listRepayments(user, requestId) };
  } catch {
    return { ok: false, message: "Could not load the repayments." };
  }
}

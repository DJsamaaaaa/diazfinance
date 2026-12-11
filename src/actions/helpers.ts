import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import type { ActionState } from "@/actions/types";

export function formToObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

/** Submitted values that are safe to echo back (never anything password-like). */
export function echoValues(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string" && !/password/i.test(k)) out[k] = v;
  }
  return out;
}

export function validationState(error: z.ZodError): ActionState {
  return {
    ok: false,
    message: "Please fix the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]>,
  };
}

/** Runs an action body, turning known errors into user-facing state and hiding unknown ones. */
export async function guarded(
  run: () => Promise<ActionState>,
  formData?: FormData,
): Promise<ActionState> {
  const values = formData ? echoValues(formData) : undefined;
  try {
    const state = await run();
    return state.ok || !values ? state : { ...state, values };
  } catch (err) {
    unstable_rethrow(err); // let Next.js handle its own redirect/notFound errors
    if (err instanceof AppError) return { ok: false, message: err.message, values };
    // Log only the message/code, never request bodies (which may hold passwords).
    console.error("Unexpected action error:", err instanceof Error ? err.message : "unknown");
    return { ok: false, message: "Something went wrong. Please try again.", values };
  }
}

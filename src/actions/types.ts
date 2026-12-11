export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Submitted non-secret values, echoed back so a failed submit does not wipe the form. */
  values?: Record<string, string>;
  /** One-time secret shown to the admin (e.g. a generated temporary password). Never persisted. */
  secret?: { label: string; value: string };
};

export const initialState: ActionState = { ok: false };

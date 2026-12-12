"use server";

import { revalidatePath } from "next/cache";
import { updateSettings } from "@/lib/data/settings";
import { authorizeAction } from "@/lib/auth/dal";
import { settingsSchema } from "@/lib/validation/schemas";
import { formToObject, guarded, validationState } from "@/actions/helpers";
import type { ActionState } from "@/actions/types";

export async function updateSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await authorizeAction("settings:manage");
    const parsed = settingsSchema.safeParse(formToObject(formData));
    if (!parsed.success) return validationState(parsed.error);
    await updateSettings(user, parsed.data);
    // The balance appears on the dashboard, reports and in the layout's workspace name.
    revalidatePath("/", "layout");
    return { ok: true, message: "Settings saved." };
  }, formData);
}

import "server-only";
import { cache } from "react";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { writeAudit, type AuditActor } from "@/lib/data/audit";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { SettingsInput } from "@/lib/validation/schemas";
import type { FinancialSettings } from "@/types/models";

// One document per family: financialSettings/{familyId}. The balance calculation reads the
// opening-balance fields from the same document (lib/data/balance.ts).
const doc = () => adminDb().collection("financialSettings").doc(env.familyId);

export const DEFAULT_WORKSPACE_NAME = "Diaz Family";

export const getSettings = cache(async (): Promise<FinancialSettings> => {
  const d = (await doc().get()).data();
  return {
    workspaceName: (d?.workspaceName as string | undefined)?.trim() || DEFAULT_WORKSPACE_NAME,
    openingBalance: Number(d?.openingBalanceCentavos ?? 0),
    openingBalanceDate: (d?.openingBalanceDate as string | null | undefined) ?? null,
  };
});

export async function updateSettings(actor: AuditActor, input: SettingsInput): Promise<void> {
  const before = await getSettings();
  await doc().set(
    {
      familyId: env.familyId,
      currency: "PHP",
      workspaceName: input.workspaceName,
      openingBalanceCentavos: input.openingBalance,
      openingBalanceDate: input.openingBalanceDate,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  const changes: string[] = [];
  if (before.workspaceName !== input.workspaceName) {
    changes.push(`workspace name "${before.workspaceName}" → "${input.workspaceName}"`);
  }
  if (before.openingBalance !== input.openingBalance) {
    changes.push(`opening balance ${formatPeso(before.openingBalance)} → ${formatPeso(input.openingBalance)}`);
  }
  if (before.openingBalanceDate !== input.openingBalanceDate) {
    const show = (d: string | null) => (d ? formatDate(d) : "none");
    changes.push(`opening balance date ${show(before.openingBalanceDate)} → ${show(input.openingBalanceDate)}`);
  }
  await writeAudit(actor, {
    action: "update",
    module: "settings",
    description: changes.length ? `Changed ${changes.join("; ")}` : "Saved settings (no changes)",
    targetId: env.familyId,
  });
}

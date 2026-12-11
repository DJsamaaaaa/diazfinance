import { AppError } from "@/lib/errors";
import type { Role } from "@/lib/auth/roles";

export type Actor = { uid: string; fullName: string; role: Role; familyMemberId: string | null };

/**
 * Which family member a transaction may be recorded for.
 * Admins may record for anyone; a family member only for themselves.
 */
export function memberForWrite(actor: Actor, requested: string, what: "income" | "expenses"): string {
  if (actor.role === "admin") return requested;
  if (!actor.familyMemberId) {
    throw new AppError(
      `Your login is not linked to a family member profile yet. Ask the administrator to link it before you record ${what}.`,
    );
  }
  if (requested !== actor.familyMemberId) {
    throw new AppError(`You can only record ${what} for yourself.`);
  }
  return actor.familyMemberId;
}

/** Admins can change any record; members only the ones they created. */
export function assertCanModify(actor: Actor, record: { createdBy: string }): void {
  if (actor.role === "admin") return;
  if (record.createdBy !== actor.uid) {
    throw new AppError("You can only change records you created.");
  }
}

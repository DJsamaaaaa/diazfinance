// Pure savings-goal maths (integer centavos, calendar dates). No Firebase here, so it is easy to test.

import type { Centavos } from "@/lib/money";

export type GoalProgress = {
  /** Whole percent, 0-100, rounded down so a goal never shows 100% until it is truly reached. */
  percent: number;
  remaining: Centavos;
  reached: boolean;
};

export function goalProgress(g: { targetAmount: Centavos; savedAmount: Centavos }): GoalProgress {
  const remaining = Math.max(0, g.targetAmount - g.savedAmount);
  const reached = g.targetAmount > 0 && g.savedAmount >= g.targetAmount;
  const percent = g.targetAmount > 0 ? Math.min(100, Math.floor((Math.max(0, g.savedAmount) * 100) / g.targetAmount)) : 0;
  return { percent: reached ? 100 : Math.min(percent, 99), remaining, reached };
}

const DAY_MS = 86_400_000;

/** Whole days from `from` to `to` (both "YYYY-MM-DD"); negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export type GoalTiming =
  | { kind: "none" }
  | { kind: "reached" }
  | { kind: "overdue"; daysLate: number }
  | { kind: "due"; daysLeft: number; perMonth: Centavos };

/**
 * Where a goal stands against its target date. `perMonth` is roughly what to set aside
 * each month (rounded up to the centavo) to still make it; at least one month is assumed.
 */
export function goalTiming(
  g: { targetAmount: Centavos; savedAmount: Centavos; targetDate: string | null },
  today: string,
): GoalTiming {
  const { reached, remaining } = goalProgress(g);
  if (reached) return { kind: "reached" };
  if (!g.targetDate) return { kind: "none" };
  const daysLeft = daysBetween(today, g.targetDate);
  if (daysLeft < 0) return { kind: "overdue", daysLate: -daysLeft };
  const months = Math.max(1, Math.ceil(daysLeft / 30.4375));
  return { kind: "due", daysLeft, perMonth: Math.ceil(remaining / months) };
}

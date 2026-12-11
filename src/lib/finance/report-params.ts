import { isReportId, type ReportId } from "@/lib/finance/reports";
import { addDays, addMonths, isValidDate, monthRange, parseYearParam, yearRange } from "@/lib/finance/dates";

export type ReportParams = {
  report: ReportId;
  from: string;
  to: string;
  /** Family member to limit income/expenses to, or null for everyone. */
  memberId: string | null;
  year: number;
};

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Longest range a report may cover, so a hand-edited URL can't read the whole database. */
export const MAX_RANGE_DAYS = 366 * 5;

/**
 * Turns query-string input into a safe, fully-defaulted report request. Anything missing or
 * malformed falls back to a sensible default; from > to is swapped; ranges are capped.
 */
export function parseReportParams(sp: Raw, today: string): ReportParams {
  const r = first(sp.report);
  const report: ReportId = isReportId(r) ? r : "income-vs-expenses";
  const year = parseYearParam(first(sp.year), new Date(`${today}T12:00:00Z`));
  const memberRaw = first(sp.member)?.trim();
  const memberId = memberRaw && memberRaw !== "all" && memberRaw.length <= 128 ? memberRaw : null;

  if (report === "annual") return { report, memberId, year, ...yearRange(year) };

  const defaults =
    report === "income-vs-expenses" ? yearRange(Number(today.slice(0, 4))) : monthRange(today.slice(0, 7));
  const f = first(sp.from);
  const t = first(sp.to);
  let from = f && isValidDate(f) ? f : defaults.from;
  let to = t && isValidDate(t) ? t : defaults.to;
  if (from > to) [from, to] = [to, from];
  const latest = addDays(from, MAX_RANGE_DAYS);
  if (to > latest) to = latest;
  return { report, memberId, year: Number(from.slice(0, 4)), from, to };
}

/** Query string for a report (used for links and the CSV export, so they always match). */
export function reportQuery(p: Partial<ReportParams> & { report: ReportId }): string {
  const q = new URLSearchParams({ report: p.report });
  if (p.report === "annual") {
    if (p.year) q.set("year", String(p.year));
  } else {
    if (p.from) q.set("from", p.from);
    if (p.to) q.set("to", p.to);
  }
  if (p.memberId) q.set("member", p.memberId);
  return q.toString();
}

/** Quick date presets shown above the filters. */
export function presets(today: string): { label: string; from: string; to: string }[] {
  const thisMonth = today.slice(0, 7);
  const last = addMonths(thisMonth, -1);
  const y = Number(today.slice(0, 4));
  return [
    { label: "This month", ...monthRange(thisMonth) },
    { label: "Last month", ...monthRange(last) },
    { label: "This year", ...yearRange(y) },
    { label: "Last year", ...yearRange(y - 1) },
  ];
}

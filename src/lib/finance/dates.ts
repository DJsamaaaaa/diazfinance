// Transaction dates are calendar dates ("YYYY-MM-DD"), not instants: a payment
// made on the 5th is on the 5th whatever the viewer's timezone. Strings sort and
// range-query correctly in Firestore. "Today" is the household's local day (PH).

export const HOUSEHOLD_TIME_ZONE = "Asia/Manila";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

export function todayLocal(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: HOUSEHOLD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function currentMonth(now: Date = new Date()): string {
  return todayLocal(now).slice(0, 7);
}

export function isValidDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(`${m[1]}-${m[2]}`) && y >= 2000 && y <= 2100;
}

export function isValidMonth(value: string): boolean {
  const m = MONTH_RE.exec(value);
  if (!m) return false;
  const mo = Number(m[2]);
  const y = Number(m[1]);
  return mo >= 1 && mo <= 12 && y >= 2000 && y <= 2100;
}

export function daysInMonth(month: string): number {
  const m = MONTH_RE.exec(month);
  if (!m) throw new Error("Invalid month");
  return new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
}

/** First and last calendar day of a month, inclusive: ["2026-02-01", "2026-02-28"]. */
export function monthRange(month: string): { from: string; to: string } {
  return { from: `${month}-01`, to: `${month}-${String(daysInMonth(month)).padStart(2, "0")}` };
}

export function addMonths(month: string, delta: number): string {
  const m = MONTH_RE.exec(month);
  if (!m) throw new Error("Invalid month");
  const idx = Number(m[1]) * 12 + (Number(m[2]) - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/** Due date of a monthly bill in `month`; days past month-end clamp (31 -> Feb 28/29). */
export function dueDateIn(month: string, dueDay: number): string {
  const day = Math.min(Math.max(1, Math.floor(dueDay)), daysInMonth(month));
  return `${month}-${String(day).padStart(2, "0")}`;
}

/** Reads `?month=` safely: anything invalid falls back to the current month. */
export function parseMonthParam(value: string | string[] | undefined, now?: Date): string {
  const v = Array.isArray(value) ? value[0] : value;
  return v && isValidMonth(v) ? v : currentMonth(now);
}

const dateFmt = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-12-11" -> "Dec 11, 2026". */
export function formatDate(date: string): string {
  const m = DATE_RE.exec(date);
  if (!m) return date;
  return dateFmt.format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))));
}

/** "2026-12" -> "December 2026". */
export function formatMonth(month: string): string {
  const m = MONTH_RE.exec(month);
  if (!m) return month;
  return monthFmt.format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)));
}

const dayMs = 86_400_000;
const shiftDays = (date: string, delta: number) => new Date(Date.parse(`${date}T00:00:00Z`) + delta * dayMs).toISOString().slice(0, 10);
export const prevDay = (date: string) => shiftDays(date, -1);
export const addDays = shiftDays;

export function yearRange(year: number): { from: string; to: string } {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function isValidYear(value: string): boolean {
  return /^\d{4}$/.test(value) && Number(value) >= 2000 && Number(value) <= 2100;
}

/** Reads `?year=` safely: anything invalid falls back to the current year. */
export function parseYearParam(value: string | string[] | undefined, now?: Date): number {
  const v = Array.isArray(value) ? value[0] : value;
  return v && isValidYear(v) ? Number(v) : Number(currentMonth(now).slice(0, 4));
}

/** Reads a `?from=`/`?to=` style date, or returns the fallback. */
export function parseDateParam(value: string | string[] | undefined, fallback: string): string {
  const v = Array.isArray(value) ? value[0] : value;
  return v && isValidDate(v) ? v : fallback;
}

/** The household-local calendar date of an ISO instant (e.g. when a record was created). */
export function localDateOf(isoInstant: string): string {
  return todayLocal(new Date(isoInstant));
}

/** "Today", "Yesterday", else "Dec 5, 2026". */
export function whenLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === prevDay(today)) return "Yesterday";
  return formatDate(date);
}

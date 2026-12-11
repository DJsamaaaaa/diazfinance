// All money is stored and computed as integer centavos (1 peso = 100 centavos).
// Floating point is never used for amounts.

export type Centavos = number;

const MAX_PESOS_DIGITS = 12; // keeps the integer well inside Number.MAX_SAFE_INTEGER

/**
 * Parses user input such as "1,234.5", "₱ 99", "0.05" into centavos.
 * Returns null for anything that isn't a valid, non-negative peso amount
 * with at most two decimal places.
 */
export function parsePesoToCentavos(input: string): Centavos | null {
  const cleaned = input.replace(/[₱\s,]/g, "");
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!m) return null;
  const whole = m[1].replace(/^0+(?=\d)/, "");
  if (whole.length > MAX_PESOS_DIGITS) return null;
  const frac = (m[2] ?? "").padEnd(2, "0");
  return Number(whole) * 100 + Number(frac);
}

export function isCentavos(n: unknown): n is Centavos {
  return typeof n === "number" && Number.isSafeInteger(n);
}

/** Formats integer centavos as "₱1,234.50" (negative: "-₱1,234.50"). */
export function formatPeso(centavos: Centavos): string {
  if (!Number.isSafeInteger(centavos)) throw new Error("Amount must be integer centavos");
  const negative = centavos < 0;
  const abs = Math.abs(centavos);
  const pesos = Math.floor(abs / 100);
  const cents = String(abs % 100).padStart(2, "0");
  const grouped = pesos.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}₱${grouped}.${cents}`;
}

/** Centavos -> plain "1234.50" string for form fields and CSV. */
export function centavosToInput(centavos: Centavos): string {
  const abs = Math.abs(centavos);
  return `${centavos < 0 ? "-" : ""}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

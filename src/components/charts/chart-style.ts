// Chart colours: the dataviz skill's categorical palette, dark-surface steps, validated
// (adjacent colour-blind separation >= 11, contrast >= 3:1 on the dark card). Green and
// red are NOT used for series: in this app they mean "money in / owed", not "category".

export const SERIES = {
  income: "#338ced", // blue
  spending: "#e76624", // orange
  balance: "#00a888", // aqua
} as const;

// Colour follows the entity, never its rank. Categories without a slot fold into grey "Other".
const CATEGORY_COLORS: Record<string, string> = {
  groceries: "#338ced",
  food: "#e76624",
  transportation: "#00a888",
  healthcare: "#d28e05",
  education: "#e24d8b",
  household: "#9887ef",
  salary: "#338ced",
  business: "#e76624",
  freelance: "#00a888",
  allowance: "#d28e05",
  bonus: "#e24d8b",
};
export const OTHER_COLOR = "#8a8a82";
export const categoryColor = (key: string) => CATEGORY_COLORS[key] ?? OTHER_COLOR;
export const hasOwnColor = (key: string) => key in CATEGORY_COLORS;

export const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 } as const;
export const GRID_STROKE = "var(--border)";

/** Whole pesos from centavos for axis ticks: full under 10,000, compact above. */
export function pesoTick(centavos: number): string {
  const pesos = centavos / 100;
  const a = Math.abs(pesos);
  const sign = pesos < 0 ? "-" : "";
  if (a >= 1_000_000) return `${sign}₱${trim(a / 1_000_000)}M`;
  if (a >= 10_000) return `${sign}₱${trim(a / 1_000)}K`;
  return `${sign}₱${Math.round(a).toLocaleString("en-PH")}`;
}
const trim = (n: number) => String(Math.round(n * 10) / 10);

export const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortMonth = (month: string) => SHORT_MONTHS[Number(month.slice(5, 7)) - 1] ?? month;

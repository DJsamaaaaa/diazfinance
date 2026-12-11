import type { Cell } from "@/lib/finance/csv";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";

/** On-screen text for a report cell (the CSV writer formats the same cells differently, on purpose). */
export function displayCell(cell: Cell): string {
  if (cell === null) return "";
  if (typeof cell === "string") return cell;
  if (typeof cell === "number") return String(cell);
  if ("centavos" in cell) return formatPeso(cell.centavos);
  return formatDate(cell.date);
}

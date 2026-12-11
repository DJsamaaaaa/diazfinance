// CSV for report exports. Cells are typed so money is written as plain decimals
// ("1234.50", never a float) and text can't be turned into a spreadsheet formula.

import { centavosToInput } from "@/lib/money";

export type Cell = string | number | null | { centavos: number } | { date: string };

function text(cell: Cell): string {
  if (cell === null) return "";
  if (typeof cell === "number") return String(cell);
  if (typeof cell === "string") {
    // Formula injection: a cell starting with = + - @ (or tab/CR) is evaluated by Excel/Sheets.
    return /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
  }
  if ("centavos" in cell) return centavosToInput(cell.centavos);
  return cell.date;
}

function escape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** RFC 4180 CSV with CRLF line ends. */
export function toCsv(headers: readonly string[], rows: readonly (readonly Cell[])[]): string {
  const line = (cells: readonly string[]) => cells.map(escape).join(",");
  return [line(headers), ...rows.map((r) => line(r.map(text)))].join("\r\n") + "\r\n";
}

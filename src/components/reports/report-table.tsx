"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Cell } from "@/lib/finance/csv";
import { displayCell } from "@/lib/finance/format-cell";
import { cn } from "@/lib/utils";

const PAGE = 25;

/** Report rows, 25 at a time, with the totals row always shown. Scrolls sideways on phones. */
export function ReportTable({
  columns,
  rows,
  totalRow,
}: {
  columns: { label: string; align?: "right" }[];
  rows: Cell[][];
  totalRow?: Cell[];
}) {
  const [shown, setShown] = useState(PAGE);
  const visible = rows.slice(0, shown);
  const right = (i: number) => columns[i]?.align === "right";

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
        <p className="font-medium">Nothing to report</p>
        <p className="mt-1 text-sm text-muted-foreground">No records match these filters. Try a wider date range.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c, i) => (
                <TableHead key={i} className={cn("whitespace-nowrap", right(i) && "text-right")}>
                  {c.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((row, r) => (
              <TableRow key={r}>
                {row.map((cell, i) => (
                  <TableCell key={i} className={cn(right(i) ? "text-right tabular-nums" : "text-muted-foreground first:text-foreground", i === 0 && "whitespace-nowrap")}>
                    {displayCell(cell)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {totalRow ? (
              <TableRow className="bg-muted/40 font-semibold hover:bg-muted/40">
                {totalRow.map((cell, i) => (
                  <TableCell key={i} className={cn(right(i) && "text-right tabular-nums")}>
                    {displayCell(cell)}
                  </TableCell>
                ))}
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
      {rows.length > PAGE ? (
        <div className="mt-3 flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <p aria-live="polite">
            Showing {Math.min(shown, rows.length)} of {rows.length}
          </p>
          {shown < rows.length ? (
            <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
              Show {Math.min(PAGE, rows.length - shown)} more
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

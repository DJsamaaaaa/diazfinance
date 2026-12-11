"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { ActionState } from "@/actions/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/utils";

export type TransactionRow = {
  id: string;
  title: string;
  category: string;
  /** Who the money is attributed to (earner / payer). */
  member: string;
  memberHeading: string;
  date: string;
  amount: number;
  note: string;
  canEdit: boolean;
};

/**
 * Shared list for income and expenses: cards on phones, table from md up.
 * Editing opens the caller's dialog; deleting is confirmed here and runs `deleteAction`.
 */
export function TransactionList({
  rows,
  noun,
  amountClass,
  onEdit,
  deleteAction,
}: {
  rows: TransactionRow[];
  noun: string;
  amountClass?: string;
  onEdit: (id: string) => void;
  deleteAction: (id: string) => Promise<ActionState>;
}) {
  const [toDelete, setToDelete] = useState<TransactionRow | null>(null);
  const [pending, startTransition] = useTransition();

  function confirmDelete() {
    const row = toDelete;
    if (!row) return;
    startTransition(async () => {
      const result = await deleteAction(row.id);
      if (result.ok) toast.success(result.message ?? "Deleted.");
      else toast.error(result.message ?? "Could not delete.");
      setToDelete(null);
    });
  }

  function menu(row: TransactionRow) {
    if (!row.canEdit) return null;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Actions for ${row.title}`}
          className="grid size-11 place-items-center rounded-lg hover:bg-muted active:bg-muted sm:size-8"
        >
          <MoreHorizontal className="size-5 sm:size-4" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => onEdit(row.id)}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setToDelete(row)}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const amountCls = cn("font-semibold tabular-nums", amountClass);

  return (
    <>
      <ul className="grid gap-2 md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start gap-2 rounded-xl border bg-card p-3 pr-1.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate font-semibold">{r.title}</p>
                <p className={amountCls}>{formatPeso(r.amount)}</p>
              </div>
              <p className="truncate text-sm text-muted-foreground">
                {r.category} · {r.member}
              </p>
              <p className="text-xs text-muted-foreground">{formatDate(r.date)}</p>
              {r.note ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.note}</p> : null}
            </div>
            {menu(r) ?? <span className="w-1.5" />}
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>{noun === "income" ? "Description" : "Expense"}</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>{rows[0]?.memberHeading ?? "Member"}</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(r.date)}</TableCell>
                <TableCell>
                  <p className="font-medium">{r.title}</p>
                  {r.note ? <p className="max-w-xs truncate text-xs text-muted-foreground">{r.note}</p> : null}
                </TableCell>
                <TableCell className="text-muted-foreground">{r.category}</TableCell>
                <TableCell className="text-muted-foreground">{r.member}</TableCell>
                <TableCell className={cn("text-right", amountCls)}>{formatPeso(r.amount)}</TableCell>
                <TableCell>{menu(r)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this {noun} record?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete ? `${toDelete.title} · ${formatPeso(toDelete.amount)} on ${formatDate(toDelete.date)}. ` : ""}
              This removes it from your totals and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={pending} onClick={confirmDelete}>
              {pending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

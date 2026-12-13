"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarClock, CalendarPlus, History, MoreHorizontal, Pause, Pencil, Play, Plus, Trash2, Wallet } from "lucide-react";
import { deleteBillAction, generateBillsAction, setBillActiveAction } from "@/actions/bills";
import { BillApprovals } from "@/components/bills/bill-approvals";
import { BillDialog } from "@/components/bills/bill-dialog";
import { BillStatusBadge } from "@/components/bills/bill-status-badge";
import { PaymentDialog } from "@/components/bills/payment-dialog";
import { PaymentHistoryDialog } from "@/components/bills/payment-history-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { billStatus, outstanding, sum, type BillStatus } from "@/lib/finance/calc";
import { BILL_CATEGORIES, labelOf } from "@/lib/finance/categories";
import { formatDate, formatMonth } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { BillInstanceRecord, BillRecord, BillRequestRecord, PaymentRequestRecord } from "@/types/models";

type Member = { id: string; name: string };
type Dialog =
  | { type: "bill"; bill?: BillRecord }
  | { type: "pay"; instance: BillInstanceRecord }
  | { type: "history"; instance: BillInstanceRecord }
  | { type: "delete"; bill: BillRecord };

const FILTERS: { value: "all" | "open" | BillStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: "To pay" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];

export function BillsManager({
  month,
  instances,
  bills,
  submitted,
  submittedPayments,
  paidThisMonth,
  members,
  today,
  canManage,
  nav,
}: {
  month: string;
  instances: BillInstanceRecord[];
  bills: BillRecord[];
  /** Member-added bills: all of them for the administrator, otherwise the viewer's own. */
  submitted: BillRequestRecord[];
  submittedPayments: PaymentRequestRecord[];
  /** Sum of non-voided payments dated within the month. */
  paidThisMonth: number;
  members: Member[];
  today: string;
  canManage: boolean;
  nav: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("all");
  const [pending, startTransition] = useTransition();
  const close = () => setDialog(null);
  const names = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);

  const rows = useMemo(
    () => instances.map((i) => ({ inst: i, status: billStatus(i, today), left: outstanding(i) })),
    [instances, today],
  );
  const visible = rows.filter((r) =>
    filter === "all" ? true : filter === "open" ? r.status !== "paid" : r.status === filter,
  );

  const dueThisMonth = sum(rows.filter((r) => r.inst.month === month).map((r) => r.inst.expectedAmount));
  const stillOwed = sum(rows.map((r) => r.left));
  const carried = sum(rows.filter((r) => r.inst.month !== month).map((r) => r.left));
  const overdue = rows.filter((r) => r.status === "overdue");
  const overdueAmount = sum(overdue.map((r) => r.left));

  function run(task: () => Promise<{ ok: boolean; message?: string }>) {
    startTransition(async () => {
      const r = await task();
      if (r.ok) toast.success(r.message ?? "Done.");
      else toast.error(r.message ?? "Something went wrong.");
      close();
    });
  }

  const assignee = (id: string | null) => (id ? (names.get(id) ?? "Former member") : "Anyone");

  function dueLabel(i: BillInstanceRecord) {
    return i.month === month ? `Due ${formatDate(i.dueDate)}` : `Due ${formatDate(i.dueDate)} · from ${formatMonth(i.month)}`;
  }

  function instanceActions(r: (typeof rows)[number]) {
    return (
      <div className="flex items-center gap-1.5">
        {r.left > 0 ? (
          <Button size="sm" onClick={() => setDialog({ type: "pay", instance: r.inst })}>
            <Wallet aria-hidden /> Pay
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Payment history for ${r.inst.name}`}
          onClick={() => setDialog({ type: "history", instance: r.inst })}
        >
          <History aria-hidden /> History
        </Button>
      </div>
    );
  }

  function billMenu(b: BillRecord) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Actions for ${b.name}`}
          className="grid size-11 place-items-center rounded-lg hover:bg-muted active:bg-muted sm:size-8"
        >
          <MoreHorizontal className="size-5 sm:size-4" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => setDialog({ type: "bill", bill: b })}>
            <Pencil /> Edit bill
          </DropdownMenuItem>
          <DropdownMenuItem disabled={pending} onClick={() => run(() => setBillActiveAction(b.id, !b.active))}>
            {b.active ? <Pause /> : <Play />} {b.active ? "Pause bill" : "Resume bill"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDialog({ type: "delete", bill: b })}>
            <Trash2 /> Delete bill
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  // Everyone can add a bill; a member's waits for approval.
  const addButton = (
    <Button onClick={() => setDialog({ type: "bill" })}>
      <Plus aria-hidden /> Add bill
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Bills"
        description="What the household owes, what has been paid, and what is overdue."
        actions={
          <>
            {canManage ? (
              <Button variant="outline" disabled={pending} onClick={() => run(() => generateBillsAction(month))}>
                <CalendarPlus aria-hidden /> Generate {formatMonth(month).split(" ")[0]} bills
              </Button>
            ) : null}
            {addButton}
          </>
        }
      />

      <BillApprovals bills={submitted} payments={submittedPayments} canManage={canManage} />

      <div className="mb-4">{nav}</div>

      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <StatCard label="Due this month" value={formatPeso(dueThisMonth)} />
        <StatCard label="Paid this month" value={formatPeso(paidThisMonth)} tone="positive" />
        <StatCard
          label="Still owed"
          value={formatPeso(stillOwed)}
          hint={carried > 0 ? `${formatPeso(carried)} from earlier months` : undefined}
        />
        <StatCard
          label="Overdue"
          value={formatPeso(overdueAmount)}
          tone={overdueAmount > 0 ? "negative" : "neutral"}
          hint={overdue.length > 0 ? `${overdue.length} bill${overdue.length === 1 ? "" : "s"}` : "Nothing overdue"}
        />
      </div>

      <Tabs defaultValue="month">
        <TabsList className="mb-4">
          <TabsTrigger value="month">{formatMonth(month).split(" ")[0]}</TabsTrigger>
          <TabsTrigger value="all">All bills ({bills.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="month">
          {rows.length === 0 ? (
            <EmptyState
              icon={<CalendarClock />}
              title={`No bills for ${formatMonth(month)}`}
              description={
                canManage
                  ? bills.length > 0
                    ? "Use Generate to create this month's recurring bills."
                    : "Add your recurring bills, like rent, electricity and internet."
                  : "No bills are due this month."
              }
              action={bills.length === 0 ? addButton : null}
            />
          ) : (
            <>
              <div role="group" aria-label="Filter bills" className="mb-3 flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={filter === f.value}
                    onClick={() => setFilter(f.value)}
                    className={cn(
                      "h-10 rounded-full border px-4 text-sm font-medium transition-colors sm:h-8 sm:px-3",
                      filter === f.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {visible.length === 0 ? (
                <EmptyState title="Nothing here" description="No bills match this filter." />
              ) : (
                <>
                  <ul className="grid gap-2 md:hidden">
                    {visible.map((r) => (
                      <li key={r.inst.id} className="rounded-xl border bg-card p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{r.inst.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {labelOf(BILL_CATEGORIES, r.inst.category)} · {assignee(r.inst.assignedMemberId)}
                            </p>
                            <p className={cn("text-sm", r.status === "overdue" ? "text-negative" : "text-muted-foreground")}>
                              {dueLabel(r.inst)}
                            </p>
                          </div>
                          <BillStatusBadge status={r.status} />
                        </div>
                        <dl className="mt-2.5 grid grid-cols-3 gap-2 text-sm">
                          <div>
                            <dt className="text-xs text-muted-foreground">Bill</dt>
                            <dd className="font-medium tabular-nums">{formatPeso(r.inst.expectedAmount)}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">Paid</dt>
                            <dd className="font-medium tabular-nums text-positive">{formatPeso(r.inst.paidAmount)}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">Left</dt>
                            <dd className={cn("font-medium tabular-nums", r.status === "overdue" && "text-negative")}>
                              {formatPeso(r.left)}
                            </dd>
                          </div>
                        </dl>
                        <div className="mt-2.5">{instanceActions(r)}</div>
                      </li>
                    ))}
                  </ul>

                  <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Bill</TableHead>
                          <TableHead>Due</TableHead>
                          <TableHead>Responsible</TableHead>
                          <TableHead className="text-right">Bill</TableHead>
                          <TableHead className="text-right">Paid</TableHead>
                          <TableHead className="text-right">Left</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="w-44">
                            <span className="sr-only">Actions</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visible.map((r) => (
                          <TableRow key={r.inst.id}>
                            <TableCell>
                              <p className="font-medium">{r.inst.name}</p>
                              <p className="text-xs text-muted-foreground">{labelOf(BILL_CATEGORIES, r.inst.category)}</p>
                            </TableCell>
                            <TableCell className={cn("whitespace-nowrap", r.status === "overdue" ? "text-negative" : "text-muted-foreground")}>
                              {formatDate(r.inst.dueDate)}
                              {r.inst.month !== month ? (
                                <span className="block text-xs text-muted-foreground">from {formatMonth(r.inst.month)}</span>
                              ) : null}
                            </TableCell>
                            <TableCell className="text-muted-foreground">{assignee(r.inst.assignedMemberId)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatPeso(r.inst.expectedAmount)}</TableCell>
                            <TableCell className="text-right tabular-nums text-positive">{formatPeso(r.inst.paidAmount)}</TableCell>
                            <TableCell className={cn("text-right font-medium tabular-nums", r.status === "overdue" && "text-negative")}>
                              {formatPeso(r.left)}
                            </TableCell>
                            <TableCell>
                              <BillStatusBadge status={r.status} />
                            </TableCell>
                            <TableCell>{instanceActions(r)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="all">
          {bills.length === 0 ? (
            <EmptyState
              icon={<CalendarClock />}
              title="No bills yet"
              description={canManage ? "Add a bill and it will appear here and in the month view." : "The administrator has not added any bills."}
              action={addButton}
            />
          ) : (
            <ul className="grid gap-2">
              {bills.map((b) => (
                <li key={b.id} className="flex items-center gap-2 rounded-xl border bg-card p-3 pr-1.5 sm:pr-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="font-semibold">{b.name}</p>
                      {!b.active ? (
                        <Badge variant="outline" className="border-muted-foreground/30 text-muted-foreground">
                          Paused
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {labelOf(BILL_CATEGORIES, b.category)} ·{" "}
                      {b.recurrence === "monthly" ? `Monthly, due day ${b.dueDay}` : `One time, ${formatDate(b.dueDate ?? "")}`} ·{" "}
                      {assignee(b.assignedMemberId)}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{formatPeso(b.expectedAmount)}</p>
                  {canManage ? billMenu(b) : null}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      {dialog?.type === "bill" ? <BillDialog bill={dialog.bill} members={members} today={today} needsApproval={!canManage} onClose={close} /> : null}
      {dialog?.type === "pay" ? <PaymentDialog instance={dialog.instance} today={today} needsApproval={!canManage} onClose={close} /> : null}
      {dialog?.type === "history" ? (
        <PaymentHistoryDialog instance={dialog.instance} canVoid={canManage} onClose={close} />
      ) : null}

      <AlertDialog open={dialog?.type === "delete"} onOpenChange={(open) => !open && close()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {dialog?.type === "delete" ? dialog.bill.name : "bill"}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the bill and its months. A bill that already has payments can&apos;t be deleted — pause
              it instead to keep the history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={() => dialog?.type === "delete" && run(() => deleteBillAction(dialog.bill.id))}
            >
              Delete bill
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { ArchiveRestore, Archive, History, MoreHorizontal, Pencil, PiggyBank, Plus, Trash2 } from "lucide-react";
import { deleteGoalAction, setGoalStatusAction } from "@/actions/savings";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { GoalDialog } from "@/components/savings/goal-dialog";
import { HistoryDialog } from "@/components/savings/history-dialog";
import { MoveDialog } from "@/components/savings/move-dialog";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { sum } from "@/lib/finance/calc";
import { formatDate } from "@/lib/finance/dates";
import { goalProgress, goalTiming } from "@/lib/finance/savings";
import { formatPeso } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { SavingsGoalRecord, SavingsMoveType, SavingsTransactionRecord } from "@/types/models";

type Dialog =
  | { kind: "goal"; goal?: SavingsGoalRecord }
  | { kind: "move"; goal: SavingsGoalRecord; type: SavingsMoveType }
  | { kind: "history"; goalId: string }
  | null;

function timingText(goal: SavingsGoalRecord, today: string): string | null {
  const t = goalTiming(goal, today);
  if (t.kind === "reached") return "Goal reached 🎉";
  if (t.kind === "none") return null;
  if (t.kind === "overdue") return `Target date ${formatDate(goal.targetDate!)} passed ${t.daysLate} ${t.daysLate === 1 ? "day" : "days"} ago`;
  const left = t.daysLeft === 0 ? "due today" : `${t.daysLeft} ${t.daysLeft === 1 ? "day" : "days"} left`;
  return `By ${formatDate(goal.targetDate!)} · ${left} · about ${formatPeso(t.perMonth)} a month`;
}

export function SavingsManager({
  goals,
  transactions,
  today,
  canManage,
}: {
  goals: SavingsGoalRecord[];
  transactions: SavingsTransactionRecord[];
  today: string;
  canManage: boolean;
}) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toDelete, setToDelete] = useState<SavingsGoalRecord | null>(null);
  const [pending, startTransition] = useTransition();
  const close = () => setDialog(null);

  const byGoal = useMemo(() => {
    const map = new Map<string, SavingsTransactionRecord[]>();
    for (const t of transactions) map.set(t.goalId, [...(map.get(t.goalId) ?? []), t]);
    return map;
  }, [transactions]);

  const active = goals.filter((g) => g.status === "active");
  const reached = goals.filter((g) => goalProgress(g).reached).length;
  const totalSaved = sum(goals.map((g) => g.savedAmount));
  const totalTarget = sum(active.map((g) => g.targetAmount));

  function run(action: () => ReturnType<typeof deleteGoalAction>) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(result.message ?? "Done.");
      else toast.error(result.message ?? "Something went wrong.");
      setToDelete(null);
    });
  }

  const newGoalButton = canManage ? (
    <Button onClick={() => setDialog({ kind: "goal" })}>
      <Plus aria-hidden /> New goal
    </Button>
  ) : null;

  const historyGoal = dialog?.kind === "history" ? goals.find((g) => g.id === dialog.goalId) : undefined;

  return (
    <>
      <PageHeader
        title="Savings"
        description="Money set aside for goals. It leaves the available balance but is never counted as an expense."
        actions={newGoalButton}
      />

      <div className="mb-5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
        <StatCard label="Total saved" value={formatPeso(totalSaved)} tone="positive" className="col-span-2 lg:col-span-1" />
        <StatCard label="Active goals" value={String(active.length)} hint={active.length ? `${formatPeso(totalTarget)} targeted` : undefined} />
        <StatCard label="Goals reached" value={String(reached)} />
      </div>

      {goals.length === 0 ? (
        <EmptyState
          icon={<PiggyBank />}
          title="No savings goals yet"
          description={
            canManage
              ? "Create a goal such as an emergency fund or a holiday, then add money to it as you save."
              : "The administrator has not created any savings goals yet."
          }
          action={newGoalButton}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {goals.map((g) => {
            const p = goalProgress(g);
            const archived = g.status === "archived";
            const note = timingText(g, today);
            const overdue = goalTiming(g, today).kind === "overdue";
            return (
              <li key={g.id} className={cn("flex flex-col gap-3 rounded-xl border bg-card p-4", archived && "opacity-75")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-semibold">{g.name}</h2>
                      {p.reached ? <Badge className="border-positive/30 bg-positive/10 text-positive" variant="outline">Reached</Badge> : null}
                      {archived ? <Badge variant="outline">Archived</Badge> : null}
                    </div>
                    {g.notes ? <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{g.notes}</p> : null}
                  </div>
                  {canManage ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label={`Actions for ${g.name}`}
                        className="-mt-1 -mr-1 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted active:bg-muted sm:size-8"
                      >
                        <MoreHorizontal className="size-5 sm:size-4" aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => setDialog({ kind: "goal", goal: g })}>
                          <Pencil /> Edit goal
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => run(() => setGoalStatusAction(g.id, !archived))}>
                          {archived ? <ArchiveRestore /> : <Archive />} {archived ? "Restore goal" : "Archive goal"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => setToDelete(g)}>
                          <Trash2 /> Delete goal
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xl font-bold tabular-nums">{formatPeso(g.savedAmount)}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">of {formatPeso(g.targetAmount)}</p>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${g.name} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={p.percent}
                    className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className={cn("h-full rounded-full transition-[width] duration-500", p.reached ? "bg-positive" : "bg-primary")}
                      style={{ width: `${p.percent}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                    <span>{p.percent}%{p.reached ? "" : ` · ${formatPeso(p.remaining)} to go`}</span>
                    {note ? <span className={cn(overdue && "text-negative")}>{note}</span> : null}
                  </div>
                </div>

                <div className="mt-auto flex flex-wrap gap-2">
                  {canManage ? (
                    <>
                      <Button size="sm" disabled={archived} onClick={() => setDialog({ kind: "move", goal: g, type: "deposit" })}>
                        <Plus aria-hidden /> Add money
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={g.savedAmount === 0}
                        onClick={() => setDialog({ kind: "move", goal: g, type: "withdrawal" })}
                      >
                        Withdraw
                      </Button>
                    </>
                  ) : null}
                  <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "history", goalId: g.id })}>
                    <History aria-hidden /> History
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dialog?.kind === "goal" ? <GoalDialog goal={dialog.goal} onClose={close} /> : null}
      {dialog?.kind === "move" ? <MoveDialog goal={dialog.goal} type={dialog.type} today={today} onClose={close} /> : null}
      {historyGoal ? (
        <HistoryDialog goal={historyGoal} transactions={byGoal.get(historyGoal.id) ?? []} canManage={canManage} onClose={close} />
      ) : null}

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{toDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              A goal that has never had money added or withdrawn can be deleted. If it has history, archive it instead.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={() => toDelete && run(() => deleteGoalAction(toDelete.id))}
            >
              {pending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

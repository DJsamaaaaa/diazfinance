"use client";

import { useMemo, useState } from "react";
import { Plus, Receipt } from "lucide-react";
import { deleteExpenseAction } from "@/actions/expenses";
import { EmptyState } from "@/components/common/empty-state";
import { ListFilters } from "@/components/common/list-filters";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { ExpenseDialog } from "@/components/transactions/expense-dialog";
import { MonthNavSlot } from "@/components/transactions/month-slot";
import { TransactionList, type TransactionRow } from "@/components/transactions/transaction-list";
import { Button } from "@/components/ui/button";
import { EXPENSE_CATEGORIES, labelOf } from "@/lib/finance/categories";
import { sum } from "@/lib/finance/calc";
import { formatMonth } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { ExpenseRecord } from "@/types/models";

type Member = { id: string; name: string; active: boolean };

const nameFrom = (names: Map<string, string>, id: string) => names.get(id) ?? "Former member";

export function ExpenseManager({
  month,
  records,
  members,
  today,
  isAdmin,
  currentUid,
  myMemberId,
  nav,
}: {
  month: string;
  records: ExpenseRecord[];
  members: Member[];
  today: string;
  isAdmin: boolean;
  currentUid: string;
  myMemberId: string | null;
  nav: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<{ record?: ExpenseRecord } | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [member, setMember] = useState("all");

  const names = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const writable = members.filter((m) => m.active && (isAdmin || m.id === myMemberId));
  const canRecord = writable.length > 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter(
      (r) =>
        (category === "all" || r.category === category) &&
        (member === "all" || r.paidBy === member) &&
        (!q ||
          r.name.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          labelOf(EXPENSE_CATEGORIES, r.category).toLowerCase().includes(q) ||
          nameFrom(names, r.paidBy).toLowerCase().includes(q)),
    );
  }, [records, query, category, member, names]);

  const total = sum(filtered.map((r) => r.amount));
  const filteredView = filtered.length !== records.length;

  const byCategory = useMemo(() => {
    const totals = new Map<string, number>();
    for (const r of filtered) totals.set(r.category, (totals.get(r.category) ?? 0) + r.amount);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  const rows: TransactionRow[] = filtered.map((r) => ({
    id: r.id,
    title: r.name,
    category: labelOf(EXPENSE_CATEGORIES, r.category),
    member: nameFrom(names, r.paidBy),
    memberHeading: "Paid by",
    date: r.date,
    amount: r.amount,
    note: r.description,
    canEdit: isAdmin || r.createdBy === currentUid,
  }));

  const recordButton = canRecord ? (
    <Button onClick={() => setDialog({})}>
      <Plus aria-hidden /> Record expense
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        title="Expenses"
        description="Everyday household spending. Bill payments live on the Bills page."
        actions={recordButton}
      />

      {!canRecord && !isAdmin ? (
        <p className="mb-4 rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground">
          Your login is not linked to a family member profile yet, so you can view expenses but not record them.
          Ask the administrator to link your account.
        </p>
      ) : null}

      <MonthNavSlot>{nav}</MonthNavSlot>

      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
        <StatCard
          label={filteredView ? "Matching expenses" : `Spent in ${formatMonth(month)}`}
          value={formatPeso(total)}
          className="col-span-2 lg:col-span-1"
        />
        <StatCard label="Entries" value={String(filtered.length)} />
        <StatCard
          label="Biggest category"
          value={byCategory[0] ? labelOf(EXPENSE_CATEGORIES, byCategory[0][0]) : "—"}
          hint={byCategory[0] ? formatPeso(byCategory[0][1]) : undefined}
        />
      </div>

      {records.length > 0 ? (
        <ListFilters
          className="mb-4"
          query={query}
          onQuery={setQuery}
          placeholder="Search expenses"
          selects={[
            {
              label: "Category",
              allLabel: "All categories",
              value: category,
              onChange: setCategory,
              options: EXPENSE_CATEGORIES.map((c) => ({ value: c.value, label: c.label })),
            },
            {
              label: "Paid by",
              allLabel: "Everyone",
              value: member,
              onChange: setMember,
              options: members.map((m) => ({ value: m.id, label: m.name })),
            },
          ]}
        />
      ) : null}

      {records.length === 0 ? (
        <EmptyState
          icon={<Receipt />}
          title={`No expenses recorded for ${formatMonth(month)}`}
          description={canRecord ? "Record groceries, fare, school costs and other spending." : "Nothing has been recorded for this month."}
          action={recordButton}
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No expenses match your filters" description="Try clearing the search or choosing All categories." />
      ) : (
        <TransactionList
          rows={rows}
          noun="expense"
          onEdit={(id) => setDialog({ record: records.find((r) => r.id === id) })}
          deleteAction={deleteExpenseAction}
        />
      )}

      {dialog ? (
        <ExpenseDialog
          record={dialog.record}
          members={writable}
          today={today}
          defaultMemberId={writable[0]?.id ?? ""}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}

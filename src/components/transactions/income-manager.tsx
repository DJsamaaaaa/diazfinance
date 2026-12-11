"use client";

import { useMemo, useState } from "react";
import { Plus, TrendingUp } from "lucide-react";
import { deleteIncomeAction } from "@/actions/income";
import { EmptyState } from "@/components/common/empty-state";
import { ListFilters } from "@/components/common/list-filters";
import { MonthNavSlot } from "@/components/transactions/month-slot";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { IncomeDialog } from "@/components/transactions/income-dialog";
import { TransactionList, type TransactionRow } from "@/components/transactions/transaction-list";
import { Button } from "@/components/ui/button";
import { INCOME_CATEGORIES, labelOf } from "@/lib/finance/categories";
import { sum } from "@/lib/finance/calc";
import { formatMonth } from "@/lib/finance/dates";
import { formatPeso } from "@/lib/money";
import type { IncomeRecord } from "@/types/models";

type Member = { id: string; name: string; active: boolean };

// Records may belong to a member who has since been deactivated; keep a readable label.
const nameFrom = (names: Map<string, string>, id: string) => names.get(id) ?? "Former member";

export function IncomeManager({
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
  records: IncomeRecord[];
  /** All family members; inactive ones keep their name on old records but cannot be chosen. */
  members: Member[];
  today: string;
  isAdmin: boolean;
  currentUid: string;
  myMemberId: string | null;
  nav: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<{ record?: IncomeRecord } | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [member, setMember] = useState("all");

  const names = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const nameOf = (id: string) => nameFrom(names, id);

  const writable = members.filter((m) => m.active && (isAdmin || m.id === myMemberId));
  const canRecord = writable.length > 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter(
      (r) =>
        (category === "all" || r.category === category) &&
        (member === "all" || r.familyMemberId === member) &&
        (!q ||
          r.description.toLowerCase().includes(q) ||
          labelOf(INCOME_CATEGORIES, r.category).toLowerCase().includes(q) ||
          nameFrom(names, r.familyMemberId).toLowerCase().includes(q)),
    );
  }, [records, query, category, member, names]);

  const total = sum(filtered.map((r) => r.amount));
  const filteredView = filtered.length !== records.length;

  const byMember = useMemo(() => {
    const totals = new Map<string, number>();
    for (const r of filtered) totals.set(r.familyMemberId, (totals.get(r.familyMemberId) ?? 0) + r.amount);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  const rows: TransactionRow[] = filtered.map((r) => ({
    id: r.id,
    title: r.description || labelOf(INCOME_CATEGORIES, r.category),
    category: labelOf(INCOME_CATEGORIES, r.category),
    member: nameOf(r.familyMemberId),
    memberHeading: "Received by",
    date: r.date,
    amount: r.amount,
    note: "",
    canEdit: isAdmin || r.createdBy === currentUid,
  }));

  const openNew = () => setDialog({});
  const recordButton = canRecord ? (
    <Button onClick={openNew}>
      <Plus aria-hidden /> Record income
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        title="Income"
        description="Everything the family has received, by person and category."
        actions={recordButton}
      />

      {!canRecord && !isAdmin ? (
        <p className="mb-4 rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground">
          Your login is not linked to a family member profile yet, so you can view income but not record it.
          Ask the administrator to link your account.
        </p>
      ) : null}

      <MonthNavSlot>{nav}</MonthNavSlot>

      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
        <StatCard
          label={filteredView ? "Matching income" : `Income in ${formatMonth(month)}`}
          value={formatPeso(total)}
          tone="positive"
          className="col-span-2 lg:col-span-1"
        />
        <StatCard label="Entries" value={String(filtered.length)} />
        <StatCard
          label="Top contributor"
          value={byMember[0] ? nameOf(byMember[0][0]) : "—"}
          hint={byMember[0] ? formatPeso(byMember[0][1]) : undefined}
        />
      </div>

      {byMember.length > 1 ? (
        <ul className="mb-4 flex flex-wrap gap-1.5" aria-label="Contribution by member">
          {byMember.map(([id, amount]) => (
            <li key={id} className="rounded-full border bg-card px-3 py-1 text-sm">
              <span className="text-muted-foreground">{nameOf(id)}</span>{" "}
              <span className="font-medium tabular-nums">{formatPeso(amount)}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {records.length > 0 ? (
        <ListFilters
          className="mb-4"
          query={query}
          onQuery={setQuery}
          placeholder="Search income"
          selects={[
            {
              label: "Category",
              allLabel: "All categories",
              value: category,
              onChange: setCategory,
              options: INCOME_CATEGORIES.map((c) => ({ value: c.value, label: c.label })),
            },
            {
              label: "Family member",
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
          icon={<TrendingUp />}
          title={`No income recorded for ${formatMonth(month)}`}
          description={canRecord ? "Record a salary, allowance or any money received." : "Nothing has been recorded for this month."}
          action={recordButton}
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No income matches your filters" description="Try clearing the search or choosing All categories." />
      ) : (
        <TransactionList
          rows={rows}
          noun="income"
          amountClass="text-positive"
          onEdit={(id) => setDialog({ record: records.find((r) => r.id === id) })}
          deleteAction={deleteIncomeAction}
        />
      )}

      {dialog ? (
        <IncomeDialog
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

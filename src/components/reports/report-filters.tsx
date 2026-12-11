"use client";

import { useState } from "react";
import { FormField, SelectField } from "@/components/common/form-field";
import { Button } from "@/components/ui/button";
import { REPORTS, type ReportId } from "@/lib/finance/reports";

/** Plain GET form (so every report has a shareable URL); only swaps dates for a year when needed. */
export function ReportFilters({
  report,
  from,
  to,
  year,
  memberId,
  members,
}: {
  report: ReportId;
  from: string;
  to: string;
  year: number;
  memberId: string | null;
  members: { id: string; name: string }[];
}) {
  const [selected, setSelected] = useState<ReportId>(report);
  const annual = selected === "annual";
  const unpaid = selected === "bills-unpaid";
  const blurb = REPORTS.find((r) => r.id === selected)?.blurb;

  return (
    <form method="get" action="/reports" className="mb-4 grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Report filters">
      <SelectField
        label="Report"
        name="report"
        value={selected}
        onChange={(e) => setSelected(e.target.value as ReportId)}
        hint={blurb}
        className="sm:col-span-2 lg:col-span-4"
      >
        {REPORTS.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </SelectField>

      {annual ? (
        <FormField label="Year" name="year" type="number" inputMode="numeric" min={2000} max={2100} defaultValue={String(year)} />
      ) : unpaid ? null : (
        <>
          <FormField label="From" name="from" type="date" defaultValue={from} required />
          <FormField label="To" name="to" type="date" defaultValue={to} required />
        </>
      )}

      {unpaid ? null : (
        <SelectField label="Family member" name="member" defaultValue={memberId ?? "all"}>
          <option value="all">Everyone</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </SelectField>
      )}

      <div className="flex items-end">
        <Button type="submit" className="w-full sm:w-auto">
          Show report
        </Button>
      </div>
    </form>
  );
}

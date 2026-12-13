import Link from "next/link";
import { ScrollText } from "lucide-react";
import { AUDIT_MODULES, auditModuleLabel } from "@/lib/audit-modules";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/common/form-field";
import type { AuditEntry } from "@/types/models";

type Filters = { user: string; module: string; from: string; to: string };

const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });

function hrefWith(filters: Filters, before?: string) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v) q.set(k, v);
  if (before) q.set("before", before);
  const text = q.toString();
  return text ? `?${text}` : "/audit-logs";
}

/** Server-rendered: filters are a plain GET form, so there is no client state to keep in sync. */
export function AuditLogView({
  entries,
  nextBefore,
  people,
  filters,
  isFirstPage,
}: {
  entries: AuditEntry[];
  nextBefore: string | null;
  people: { value: string; label: string }[];
  filters: Filters;
  isFirstPage: boolean;
}) {
  const filtered = Object.values(filters).some(Boolean);
  return (
    <>
      <PageHeader title="Audit logs" description="Who did what, and when. Entries cannot be edited or deleted. Passwords are never recorded." />

      <form method="get" className="mb-4 grid gap-3 rounded-xl border bg-card p-3.5 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <SelectField label="Person" name="user" defaultValue={filters.user}>
          <option value="">Everyone</option>
          {people.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </SelectField>
        <SelectField label="Area" name="module" defaultValue={filters.module}>
          <option value="">All areas</option>
          {AUDIT_MODULES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </SelectField>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="f-from">From</Label>
          <Input id="f-from" name="from" type="date" defaultValue={filters.from} />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="f-to">To</Label>
          <Input id="f-to" name="to" type="date" defaultValue={filters.to} />
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">
            Filter
          </Button>
          {filtered ? (
            <Link href="/audit-logs" className={buttonVariants({ variant: "outline" })}>
              Clear
            </Link>
          ) : null}
        </div>
      </form>

      {entries.length === 0 ? (
        <EmptyState
          icon={<ScrollText />}
          title={filtered || !isFirstPage ? "No entries match" : "Nothing recorded yet"}
          description={filtered ? "Try a wider date range or clear the filters." : "Changes made in the app will appear here."}
        />
      ) : (
        <ul className="grid gap-2" aria-label="Audit entries">
          {entries.map((e) => (
            <li key={e.id} className="rounded-xl border bg-card p-3.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Badge variant="outline">{auditModuleLabel(e.module)}</Badge>
                <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{e.action}</span>
                <time dateTime={e.createdAt} className="ml-auto text-xs text-muted-foreground">
                  {when.format(new Date(e.createdAt))}
                </time>
              </div>
              <p className="mt-1.5 text-sm">{e.description}</p>
              <p className="mt-1 text-xs text-muted-foreground">by {e.userName || "Unknown"}</p>
            </li>
          ))}
        </ul>
      )}

      {nextBefore ? (
        <div className="mt-4 flex justify-center">
          <Link href={hrefWith(filters, nextBefore)} className={buttonVariants({ variant: "outline" })}>
            Show older entries
          </Link>
        </div>
      ) : null}
      {!isFirstPage ? (
        <p className="mt-3 text-center text-sm">
          <Link href={hrefWith(filters)} className="text-primary hover:underline">
            Back to newest
          </Link>
        </p>
      ) : null}
    </>
  );
}

"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };

const selectClass =
  "h-11 min-w-0 flex-1 rounded-lg border border-input bg-input/20 px-2.5 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9 sm:flex-none sm:text-sm";

/** Search box plus any number of "All X" dropdowns, all controlled by the caller. */
export function ListFilters({
  query,
  onQuery,
  placeholder = "Search",
  selects,
  className,
}: {
  query: string;
  onQuery: (v: string) => void;
  placeholder?: string;
  selects: { label: string; allLabel: string; value: string; onChange: (v: string) => void; options: Option[] }[];
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:items-center", className)}>
      <div className="relative sm:w-64">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="pl-9 sm:pl-9"
        />
      </div>
      <div className="flex gap-2">
        {selects.map((s) => (
          <select
            key={s.label}
            aria-label={s.label}
            value={s.value}
            onChange={(e) => s.onChange(e.target.value)}
            className={selectClass}
          >
            <option value="all">{s.allLabel}</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ))}
      </div>
    </div>
  );
}

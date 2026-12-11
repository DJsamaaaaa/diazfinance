import { Badge } from "@/components/ui/badge";
import type { BillStatus } from "@/lib/finance/calc";
import { cn } from "@/lib/utils";

const styles: Record<BillStatus, { label: string; className: string }> = {
  paid: { label: "Paid", className: "border-positive/30 bg-positive/10 text-positive" },
  overdue: { label: "Overdue", className: "border-negative/30 bg-negative/10 text-negative" },
  partial: { label: "Partly paid", className: "border-foreground/25 bg-secondary text-foreground" },
  unpaid: { label: "Unpaid", className: "border-border text-muted-foreground" },
};

// Green and red are reserved for money meaning (paid / overdue); the in-between
// states stay neutral so the two that matter stand out.
export function BillStatusBadge({ status }: { status: BillStatus }) {
  const s = styles[status];
  return (
    <Badge variant="outline" className={cn(s.className)}>
      {s.label}
    </Badge>
  );
}

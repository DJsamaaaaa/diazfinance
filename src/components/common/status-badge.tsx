import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: "active" | "inactive" }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        status === "active"
          ? "border-positive/30 bg-positive/10 text-positive"
          : "border-muted-foreground/30 bg-muted text-muted-foreground",
      )}
    >
      {status === "active" ? "Active" : "Inactive"}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: "admin" | "member" }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        role === "admin"
          ? "border-foreground/30 bg-secondary text-foreground"
          : "border-border text-muted-foreground",
      )}
    >
      {role === "admin" ? "Administrator" : "Family Member"}
    </Badge>
  );
}

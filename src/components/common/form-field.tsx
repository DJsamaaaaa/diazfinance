import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Errors = Record<string, string[] | undefined> | undefined;

export function FormField({
  label,
  name,
  errors,
  hint,
  className,
  icon: Icon,
  ...inputProps
}: {
  label: string;
  name: string;
  errors?: Errors;
  hint?: string;
  className?: string;
  /** Optional leading icon (decorative). */
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
} & Omit<React.ComponentProps<typeof Input>, "name">) {
  const error = errors?.[name]?.[0];
  const id = `f-${name}`;
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {Icon ? (
          <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        ) : null}
        <Input
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          {...inputProps}
          className={cn(Icon && "pl-10 sm:pl-10")}
        />
      </div>
      {error ? (
        <p id={`${id}-err`} className="text-xs text-negative" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function SelectField({
  label,
  name,
  errors,
  hint,
  className,
  children,
  ...selectProps
}: {
  label: string;
  name: string;
  errors?: Errors;
  hint?: string;
  className?: string;
} & Omit<React.ComponentProps<"select">, "name">) {
  const error = errors?.[name]?.[0];
  const id = `f-${name}`;
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <select
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          className="h-11 w-full appearance-none rounded-lg border border-input bg-input/20 pr-9 pl-3 text-base sm:h-9 sm:pl-2.5 sm:text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive disabled:opacity-50"
          {...selectProps}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
      </div>
      {error ? (
        <p className="text-xs text-negative" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

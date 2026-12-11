"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Errors = Record<string, string[] | undefined> | undefined;

/** Password input with a leading lock icon and a show/hide toggle (a big help when typing on a phone). */
export function PasswordField({
  label,
  name,
  errors,
  hint,
  className,
  icon = true,
  ...inputProps
}: {
  label: string;
  name: string;
  errors?: Errors;
  hint?: string;
  className?: string;
  icon?: boolean;
} & Omit<React.ComponentProps<typeof Input>, "name" | "type">) {
  const [shown, setShown] = useState(false);
  const error = errors?.[name]?.[0];
  const id = `f-${name}`;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {icon ? (
          <Lock aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        ) : null}
        <Input
          id={id}
          name={name}
          type={shown ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          className={cn(icon && "pl-10", "pr-12")}
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground active:bg-muted"
        >
          {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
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

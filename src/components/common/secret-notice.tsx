"use client";

import { useState } from "react";
import { Check, Copy, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shows a one-time secret (temporary password). It lives only in component state. */
export function SecretNotice({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-3 rounded-lg border border-primary/20 bg-accent/60 p-4">
      <div className="flex items-start gap-2 text-sm text-accent-foreground">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          Give this to the family member directly. It is not stored anywhere and cannot be shown
          again. They will be asked to choose a new password at first login.
        </p>
      </div>
      <div className="grid gap-1">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <div className="flex items-center gap-2">
          <code className="flex-1 select-all rounded-md border bg-background px-3 py-2 font-mono text-sm tracking-wide">
            {value}
          </code>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>
    </div>
  );
}

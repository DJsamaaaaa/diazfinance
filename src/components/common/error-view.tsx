import type { ReactNode } from "react";

/** Friendly full-width message used by the error and not-found pages. Server- and client-safe. */
export function ErrorView({
  code,
  title,
  description,
  reference,
  actions,
}: {
  code: string;
  title: string;
  description: string;
  /** Short id that matches the server log line, shown so the administrator can look it up. */
  reference?: string;
  actions: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-[60dvh] w-full max-w-md flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <p className="font-mono text-sm tracking-widest text-muted-foreground">{code}</p>
      <h1 className="text-2xl font-semibold text-balance">{title}</h1>
      <p className="text-muted-foreground text-pretty">{description}</p>
      {reference ? <p className="font-mono text-xs text-muted-foreground">Reference: {reference}</p> : null}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">{actions}</div>
    </div>
  );
}

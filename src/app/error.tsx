"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorView } from "@/components/common/error-view";

// Catches errors in any page and in the app shell (layout). Next.js shows only a generic message
// plus a digest in production, so nothing sensitive reaches the browser.
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return (
    <ErrorView
      code="Error"
      title="Something went wrong"
      description="We could not load this page. Your data is safe. Please try again, and tell the administrator if it keeps happening."
      reference={digest}
      actions={
        <>
          <Button onClick={() => retry()}>Try again</Button>
          <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
            Go to the dashboard
          </Link>
        </>
      }
    />
  );
}

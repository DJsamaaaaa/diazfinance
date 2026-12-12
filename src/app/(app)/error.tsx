"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorView } from "@/components/common/error-view";

// Page-level errors keep the sidebar and header, because this boundary sits inside the app layout.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return (
    <ErrorView
      code="Error"
      title="This page could not load"
      description="Something went wrong while loading this page. Your data is safe. Try again, or open another page from the menu."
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

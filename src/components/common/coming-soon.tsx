import { Sparkle } from "@/components/common/sparkle";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";

export function ComingSoon({ title, phase, note }: { title: string; phase: number; note: string }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState
        icon={<Sparkle className="size-8" />}
        title={`Coming in Phase ${phase}`}
        description={note}
      />
    </>
  );
}

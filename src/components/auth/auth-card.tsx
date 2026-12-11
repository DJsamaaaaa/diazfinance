import { Sparkle } from "@/components/common/sparkle";

/** The frosted sign-in panel: gold hairline edge fading to neutral, over the card art and glow. */
export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-[linear-gradient(155deg,oklch(0.8_0.125_92/0.6),oklch(1_0_0/0.1)_32%,oklch(1_0_0/0.05))] p-px shadow-[0_30px_60px_-24px_rgb(0_0_0/0.8)]">
      <div className="rounded-[calc(1rem-1px)] bg-card/85 p-6 backdrop-blur-xl sm:p-7">
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
            <Sparkle className="size-4" animate={false} />
          </div>
          {description ? <p className="mt-1.5 text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

import { Layers, ShieldCheck, WalletCards } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { Sparkle } from "@/components/common/sparkle";
import { CardArt } from "@/components/auth/card-art";

const PILLS = [
  { icon: ShieldCheck, label: "Invite-only access" },
  { icon: Layers, label: "One shared ledger" },
  { icon: WalletCards, label: "Made for pesos" },
];

/**
 * Shared frame for every signed-out / forced-password screen.
 * Phone order: heading → form → facts (the form is never pushed below the fold).
 * Desktop: heading + facts in the left column, card art + form in the right.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate min-h-dvh overflow-hidden">
      {/* atmosphere: fading grid, warm corner light, film grain */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,oklch(1_0_0/0.045)_1px,transparent_1px),linear-gradient(to_bottom,oklch(1_0_0/0.045)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_75%_60%_at_50%_28%,black,transparent_75%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -right-32 -z-10 size-[26rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--glow)_55%,transparent),transparent)] opacity-40 lg:size-[42rem] lg:opacity-60"
      />
      <div aria-hidden className="auth-grain pointer-events-none absolute inset-0 -z-10" />

      <div className="mx-auto grid min-h-dvh w-full max-w-6xl grid-rows-[auto_1fr] gap-6 px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-8 lg:gap-8 lg:py-8">
        <header className="flex items-center justify-between">
          <Brand />
          <p className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
            <span className="size-1.5 rounded-full bg-positive" aria-hidden />
            Private family workspace
          </p>
        </header>

        <div className="grid content-start gap-7 lg:grid-cols-[1.1fr_1fr] lg:content-center lg:items-center lg:gap-x-14 lg:gap-y-8">
          <section className="relative lg:col-start-1 lg:row-start-1 lg:self-end">
            {/* phones: the cards peek in from the corner, cropped, behind the heading */}
            <CardArt
              halo={false}
              seal={false}
              className="pointer-events-none absolute -top-10 -right-[14.5rem] -z-10 w-[34rem] origin-top-right scale-[0.55] opacity-80 sm:-right-24 sm:scale-[0.7] lg:hidden"
            />
            <Sparkle className="absolute top-[-2.75rem] left-0 hidden size-7 lg:block" />
            <Sparkle className="absolute top-3 right-4 hidden size-3.5 lg:block" />
            <h1 className="relative max-w-[13ch] text-[clamp(2.4rem,10vw,3rem)] leading-[1.04] font-bold tracking-tight lg:max-w-none lg:text-[clamp(2.75rem,5.2vw,4.75rem)]">
              Your family&apos;s money, in one <span className="text-primary">private place.</span>
            </h1>
            <p className="relative mt-4 max-w-md text-base leading-relaxed text-foreground/85 lg:mt-5">
              See what came in, what went out and what is still due, together. Accounts are created by
              your administrator, so only your household gets in.
            </p>
          </section>

          <section className="relative lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <CardArt className="hidden lg:block" />
            <div className="relative z-10 mx-auto w-full max-w-sm lg:-mt-14">{children}</div>
          </section>

          <ul className="flex flex-wrap gap-2 lg:col-start-1 lg:row-start-2 lg:self-start">
            {PILLS.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-2 rounded-full border border-border bg-card/70 px-3.5 py-2 text-sm text-foreground/90"
              >
                <Icon className="size-4 text-primary" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}

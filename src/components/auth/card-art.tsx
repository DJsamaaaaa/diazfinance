import { Sparkle } from "@/components/common/sparkle";

/**
 * Layered black + gold payment-card illustration, drawn in CSS/SVG (no raster).
 * Purely decorative; contains no real card data.
 */
function Chip() {
  return (
    <svg aria-hidden viewBox="0 0 44 34" className="h-7 w-9">
      <defs>
        <linearGradient id="chip-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="oklch(0.9 0.1 95)" />
          <stop offset="1" stopColor="oklch(0.64 0.11 85)" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="42" height="32" rx="6" fill="url(#chip-g)" />
      <path d="M1 12h14M29 12h14M1 22h14M29 22h14M15 1v32M29 1v32M15 17h14" stroke="oklch(0.42 0.07 85)" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

function Contactless({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M8.5 8.5a5 5 0 0 1 0 7" />
      <path d="M12 6a8.5 8.5 0 0 1 0 12" />
      <path d="M15.5 3.5a12 12 0 0 1 0 17" />
    </svg>
  );
}

/** Rotating wordmark seal, echoing a badge stamped on the card. */
function Seal({ className }: { className?: string }) {
  return (
    <div aria-hidden className={className}>
      <div className="relative size-28">
        <svg viewBox="0 0 100 100" className="seal-spin absolute inset-0 size-full">
          <defs>
            <path id="seal-ring" d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0" />
          </defs>
          <text fontSize="9.5" fontWeight="600" letterSpacing="2.4" fill="currentColor" className="text-foreground/85">
            <textPath href="#seal-ring" textLength="228" lengthAdjust="spacing">
              PRIVATE • FAMILY • LEDGER • PESOS •
            </textPath>
          </text>
        </svg>
        <div className="absolute inset-[22%] grid place-items-center rounded-full border border-primary/60 bg-background/80">
          <Sparkle className="size-6" animate={false} />
        </div>
      </div>
    </div>
  );
}

export function CardArt({ className, halo = true, seal = true }: { className?: string; halo?: boolean; seal?: boolean }) {
  return (
    <div aria-hidden className={className}>
      <div className="relative mx-auto h-80 w-full max-w-xl select-none">
        {/* light source behind the cards */}
        {halo ? (
          <div className="pointer-events-none absolute -inset-x-28 -inset-y-20 bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--glow-bright)_95%,transparent),color-mix(in_oklch,var(--glow)_45%,transparent)_55%,transparent)]" />
        ) : null}

        {/* gold card, behind */}
        <div className="card-rise absolute top-4 left-0" style={{ animationDelay: "120ms" }}>
          <div
            className="card-drift relative h-52 w-80 -rotate-[9deg] overflow-hidden rounded-2xl p-5 shadow-[0_24px_40px_-16px_rgb(0_0_0/0.7)] ring-1 ring-white/30 ring-inset"
            style={{ animationDelay: "-3s", background: "linear-gradient(135deg, oklch(0.9 0.1 95), oklch(0.74 0.12 90) 45%, oklch(0.62 0.11 84))" }}
          >
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(112deg,transparent_28%,rgb(255_255_255/0.38)_46%,transparent_62%)]" />
            <p className="relative text-[10px] font-semibold tracking-[0.22em] text-black/60 uppercase">Diaz Finance</p>
            <div className="relative mt-5">
              <Chip />
            </div>
            <Contactless className="absolute top-5 right-5 size-6 text-black/45" />
          </div>
        </div>

        {/* black card, in front */}
        <div className="card-rise absolute top-12 right-0" style={{ animationDelay: "280ms" }}>
          <div
            className="card-drift relative h-56 w-[22rem] rotate-[6deg] overflow-hidden rounded-2xl p-5 shadow-[0_30px_50px_-18px_rgb(0_0_0/0.85)] ring-1 ring-white/20 ring-inset"
            style={{ background: "linear-gradient(150deg, oklch(0.3 0.008 85), oklch(0.13 0.004 85) 60%, oklch(0.1 0.004 85))" }}
          >
            <svg aria-hidden viewBox="0 0 352 224" className="pointer-events-none absolute inset-0 size-full opacity-[0.14]" fill="none" stroke="oklch(0.85 0.1 92)" strokeWidth="1">
              <circle cx="300" cy="190" r="70" />
              <circle cx="300" cy="190" r="110" />
              <circle cx="300" cy="190" r="150" />
              <circle cx="300" cy="190" r="190" />
            </svg>
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(112deg,transparent_30%,rgb(255_255_255/0.09)_48%,transparent_62%)]" />
            <div className="relative flex items-start justify-between">
              <Chip />
              <div className="flex items-center gap-2 text-white/60">
                <Contactless className="size-6" />
                <Sparkle className="size-4" animate={false} />
              </div>
            </div>
            <p className="relative mt-9 text-lg font-medium tracking-[0.22em] text-white/90 tabular-nums">•••• •••• •••• 2026</p>
            <div className="relative mt-3 flex items-end justify-between text-[10px] tracking-[0.2em] text-white/55 uppercase">
              <span>Household</span>
              <span>Private</span>
            </div>
          </div>
        </div>

        {seal ? <Seal className="absolute -top-14 -left-14 z-20" /> : null}
      </div>
    </div>
  );
}

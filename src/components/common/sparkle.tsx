import { cn } from "@/lib/utils";

/** Four-point sparkle: the recurring gold ornament. Decorative only. */
export function Sparkle({ className, animate = true }: { className?: string; animate?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={cn("size-6 fill-current text-primary", animate && "sparkle", className)}
    >
      <path d="M12 0C12.8 7 17 11.2 24 12C17 12.8 12.8 17 12 24C11.2 17 7 12.8 0 12C7 11.2 11.2 7 12 0Z" />
    </svg>
  );
}

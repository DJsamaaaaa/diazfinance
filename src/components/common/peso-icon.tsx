/** Peso sign sized like a lucide icon, for FormField's `icon` prop. */
export function PesoIcon({ className }: { className?: string }) {
  return (
    <span aria-hidden className={className} style={{ lineHeight: 1, fontSize: "0.95rem", fontWeight: 600 }}>
      ₱
    </span>
  );
}

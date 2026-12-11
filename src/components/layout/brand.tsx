import { Sparkle } from "@/components/common/sparkle";

export function Brand() {
  return (
    <div className="flex items-center gap-2">
      <Sparkle className="size-6" animate={false} />
      <p className="text-lg leading-none font-bold tracking-tight">
        Diaz<span className="text-primary">Finance</span>
      </p>
    </div>
  );
}

import { cn } from "@/lib/utils";

export const APP_NAME = "Loopa";

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-xl font-extrabold tracking-tight", className)}>
      <img src="/favicon.svg" alt="" width={28} height={28} className="size-7" />
      {APP_NAME}
    </span>
  );
}

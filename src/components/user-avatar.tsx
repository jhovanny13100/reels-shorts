import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export function UserAvatar({
  name,
  src,
  className,
}: {
  name: string;
  src: string | null;
  className?: string;
}) {
  return (
    <Avatar className={cn("size-10 border border-border", className)}>
      {src ? <AvatarImage src={src} alt="" className="object-cover" /> : null}
      <AvatarFallback className="bg-secondary font-display font-bold text-secondary-foreground uppercase">
        {name.slice(0, 1) || "?"}
      </AvatarFallback>
    </Avatar>
  );
}

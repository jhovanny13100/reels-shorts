import { Link } from "@tanstack/react-router";
import { Home, LogIn, Plus, User } from "lucide-react";
import type { ReactNode } from "react";

import { Brand } from "@/components/brand";
import { useAuth, useMyProfile } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

const itemClass =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";
const activeClass = "text-foreground bg-accent";
const tabClass =
  "flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted-foreground";

function ProfileLink({ variant }: { variant: "side" | "tab" }) {
  const { user } = useAuth();
  const { data: profile } = useMyProfile();
  const className = variant === "side" ? itemClass : tabClass;
  const activeProps = { className: variant === "side" ? activeClass : "text-foreground" };
  if (user && profile) {
    return (
      <Link to="/u/$username" params={{ username: profile.username }} className={className} activeProps={activeProps}>
        <User className="size-6" aria-hidden="true" />
        Perfil
      </Link>
    );
  }
  return (
    <Link to="/auth" className={className} activeProps={activeProps}>
      <LogIn className="size-6" aria-hidden="true" />
      Entrar
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh bg-background text-foreground">
      <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r border-border bg-sidebar p-5 md:flex">
        <Link to="/" aria-label="Loopa, inicio">
          <Brand />
        </Link>
        <nav className="flex flex-col gap-1" aria-label="Principal">
          <Link to="/" className={itemClass} activeProps={{ className: activeClass }} activeOptions={{ exact: true }}>
            <Home className="size-6" aria-hidden="true" />
            Inicio
          </Link>
          <ProfileLink variant="side" />
        </nav>
        <Link
          to="/upload"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-display font-bold text-primary-foreground transition-transform hover:scale-[1.02]"
        >
          <Plus className="size-5" aria-hidden="true" />
          Subir video
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="relative min-h-0 flex-1">{children}</main>
        <nav
          className="flex h-16 shrink-0 items-stretch border-t border-border bg-background md:hidden"
          aria-label="Principal"
        >
          <Link to="/" className={tabClass} activeProps={{ className: "text-foreground" }} activeOptions={{ exact: true }}>
            <Home className="size-6" aria-hidden="true" />
            Inicio
          </Link>
          <Link to="/upload" className={cn(tabClass, "text-foreground")} aria-label="Subir video">
            <span className="flex h-9 w-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Plus className="size-6" aria-hidden="true" />
            </span>
          </Link>
          <ProfileLink variant="tab" />
        </nav>
      </div>
    </div>
  );
}

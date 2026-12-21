import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Cambiar contraseña — Loopa" },
      { name: "description", content: "Elige una contraseña nueva para tu cuenta de Loopa." },
      { property: "og:title", content: "Cambiar contraseña — Loopa" },
      { property: "og:description", content: "Elige una contraseña nueva para tu cuenta de Loopa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password.length < 8) {
      setProblem("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    setProblem(null);
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setProblem("No se pudo cambiar la contraseña. Pide un enlace nuevo e inténtalo otra vez.");
      return;
    }
    toast.success("Contraseña actualizada.");
    await navigate({ to: "/", replace: true });
  }

  // The emailed link signs the person in; without a session there is nothing to reset.
  const canReset = !!user;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-sm">
        <Link to="/" aria-label="Loopa, inicio" className="inline-block">
          <Brand className="text-2xl" />
        </Link>
        <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight">Nueva contraseña</h1>

        {loading ? (
          <p className="mt-4 text-muted-foreground">Comprobando el enlace…</p>
        ) : !canReset ? (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-muted-foreground">
              Este enlace ya no sirve o caducó. Pide uno nuevo desde la pantalla de entrada.
            </p>
            <Button asChild className="h-11 rounded-xl">
              <Link to="/auth">Ir a entrar</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-password">Contraseña nueva</Label>
              <Input
                id="new-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                required
                className="h-11 rounded-xl"
              />
            </div>
            {problem ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {problem}
              </p>
            ) : null}
            <Button type="submit" disabled={busy} className="h-12 rounded-xl font-display text-base font-bold">
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Guardar contraseña
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

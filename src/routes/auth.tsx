import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { ProviderButtons } from "@/components/sign-in-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { isValidUsername, normalizeUsername } from "@/lib/video-rules";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar o crear cuenta — Loopa" },
      { name: "description", content: "Entra a Loopa o crea tu cuenta para subir videos, dar me gusta y comentar." },
      { property: "og:title", content: "Entrar o crear cuenta — Loopa" },
      {
        property: "og:description",
        content: "Entra a Loopa o crea tu cuenta para subir videos, dar me gusta y comentar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const titles: Record<Mode, string> = {
  signin: "Entra a tu cuenta",
  signup: "Crea tu cuenta",
  forgot: "Recupera tu contraseña",
};

function AuthPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Leave this page once a session exists (after any sign-in method).
  useEffect(() => {
    if (user) void navigate({ to: "/", replace: true });
  }, [user, navigate]);

  function switchMode(next: Mode) {
    setMode(next);
    setProblem(null);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setProblem(null);
    setNotice(null);

    if (mode === "signup" && !isValidUsername(username)) {
      setProblem("El usuario debe tener de 3 a 30 letras, números, puntos o guiones bajos.");
      return;
    }
    if (mode !== "forgot" && password.length < 8) {
      setProblem("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    setBusy(true);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setProblem(
          error.code === "email_not_confirmed"
            ? "Confirma tu correo con el enlace que te enviamos antes de entrar."
            : "Correo o contraseña incorrectos.",
        );
      }
    } else if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin, data: { username } },
      });
      if (error) {
        setProblem(
          error.code === "weak_password"
            ? "Esa contraseña es muy débil o apareció en filtraciones. Elige otra."
            : "No se pudo crear la cuenta. Revisa los datos e inténtalo de nuevo.",
        );
      } else if (!data.session) {
        setNotice("Te enviamos un correo. Abre el enlace para confirmar tu cuenta y entrar.");
      }
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) toast.error("No se pudo enviar el correo. Inténtalo de nuevo.");
      else setNotice("Si ese correo tiene cuenta, te enviamos un enlace para cambiar la contraseña.");
    }
    setBusy(false);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-sm">
        <Link to="/" aria-label="Loopa, inicio" className="inline-block">
          <Brand className="text-2xl" />
        </Link>
        <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight">{titles[mode]}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "forgot"
            ? "Escribe tu correo y te enviamos un enlace."
            : "Para subir videos, dar me gusta y comentar."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          {mode === "signup" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="username">Usuario</Label>
              <Input
                id="username"
                value={username}
                onChange={(event) => setUsername(normalizeUsername(event.target.value))}
                autoCapitalize="none"
                autoComplete="username"
                placeholder="tu_usuario"
                required
                className="h-11 rounded-xl"
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              className="h-11 rounded-xl"
            />
          </div>

          {mode !== "forgot" ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Contraseña</Label>
                {mode === "signin" ? (
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    ¿La olvidaste?
                  </button>
                ) : null}
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                className="h-11 rounded-xl"
              />
            </div>
          ) : null}

          {problem ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {problem}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="flex items-start gap-2 rounded-xl bg-secondary p-3 text-sm">
              <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              {notice}
            </p>
          ) : null}

          <Button type="submit" disabled={busy} className="h-12 rounded-xl font-display text-base font-bold">
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {mode === "signin" ? "Entrar" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"}
          </Button>
        </form>

        {mode !== "forgot" ? (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />o<span className="h-px flex-1 bg-border" />
            </div>
            <ProviderButtons />
          </>
        ) : null}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "signin" ? "¿No tienes cuenta? " : "¿Ya tienes cuenta? "}
          <button
            type="button"
            onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            {mode === "signin" ? "Crear cuenta" : "Entrar"}
          </button>
        </p>
      </div>
    </div>
  );
}

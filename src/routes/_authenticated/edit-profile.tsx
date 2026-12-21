import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import { useMyProfile } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { isStoredAvatar } from "@/lib/media";
import { isValidUsername, normalizeUsername } from "@/lib/video-rules";

const AVATAR_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export const Route = createFileRoute("/_authenticated/edit-profile")({
  head: () => ({
    meta: [
      { title: "Editar perfil — Loopa" },
      { name: "description", content: "Cambia tu nombre, tu usuario, tu foto y tu biografía en Loopa." },
      { property: "og:title", content: "Editar perfil — Loopa" },
      { property: "og:description", content: "Cambia tu nombre, tu usuario, tu foto y tu biografía en Loopa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditProfilePage,
});

function EditProfilePage() {
  const { user } = Route.useRouteContext();
  const { data: profile, isPending } = useMyProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile || loaded) return;
    setUsername(profile.username);
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setLoaded(true);
  }, [profile, loaded]);

  useEffect(() => {
    if (!photo) {
      setPhotoUrl(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    if (!picked) return;
    if (!AVATAR_TYPES[picked.type]) {
      setProblem("La foto debe ser JPG, PNG o WebP.");
      return;
    }
    if (picked.size > MAX_AVATAR_BYTES) {
      setProblem("La foto pesa más de 5 MB.");
      return;
    }
    setProblem(null);
    setPhoto(picked);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!profile || saving) return;
    if (!isValidUsername(username)) {
      setProblem("El usuario debe tener de 3 a 30 letras, números, puntos o guiones bajos.");
      return;
    }
    setProblem(null);
    setSaving(true);

    let avatarValue = profile.avatarValue;
    let uploadedPath: string | null = null;
    if (photo) {
      uploadedPath = `${user.id}/${crypto.randomUUID()}.${AVATAR_TYPES[photo.type] ?? "jpg"}`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(uploadedPath, photo, { contentType: photo.type });
      if (error) {
        setSaving(false);
        toast.error("No se pudo subir la foto. Inténtalo de nuevo.");
        return;
      }
      avatarValue = uploadedPath;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        username,
        display_name: displayName.trim(),
        bio: bio.trim(),
        avatar_url: avatarValue,
      })
      .eq("id", user.id);

    if (error) {
      if (uploadedPath) await supabase.storage.from("avatars").remove([uploadedPath]);
      setSaving(false);
      if (error.code === "23505") setProblem("Ese usuario ya está en uso. Prueba con otro.");
      else toast.error("No se pudieron guardar los cambios. Inténtalo de nuevo.");
      return;
    }

    if (uploadedPath && isStoredAvatar(profile.avatarValue)) {
      await supabase.storage.from("avatars").remove([profile.avatarValue]);
    }
    await queryClient.invalidateQueries();
    toast.success("Perfil actualizado.");
    await navigate({ to: "/u/$username", params: { username } });
  }

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <form onSubmit={handleSubmit} className="mx-auto flex max-w-md flex-col gap-5 px-4 py-8">
          <h1 className="font-display text-3xl font-extrabold tracking-tight">Editar perfil</h1>

          {isPending ? (
            <p className="text-muted-foreground">Cargando tu perfil…</p>
          ) : !profile ? (
            <p className="text-muted-foreground">No encontramos tu perfil. Recarga la página.</p>
          ) : (
            <>
              <div className="flex flex-col items-center gap-3">
                <UserAvatar
                  name={username || profile.username}
                  src={photoUrl ?? profile.avatar}
                  className="size-24 text-3xl"
                />
                <input
                  ref={inputRef}
                  type="file"
                  accept={Object.keys(AVATAR_TYPES).join(",")}
                  onChange={handlePhoto}
                  className="sr-only"
                  aria-label="Foto de perfil"
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="rounded-xl"
                  onClick={() => inputRef.current?.click()}
                >
                  <Camera aria-hidden="true" />
                  Cambiar foto
                </Button>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="display-name">Nombre</Label>
                <Input
                  id="display-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={50}
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="username">Usuario</Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(event) => setUsername(normalizeUsername(event.target.value))}
                  autoCapitalize="none"
                  autoComplete="username"
                  className="h-11 rounded-xl"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="bio">Biografía</Label>
                <Textarea
                  id="bio"
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  maxLength={160}
                  rows={3}
                  className="rounded-xl"
                />
              </div>

              {problem ? (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {problem}
                </p>
              ) : null}

              <Button type="submit" disabled={saving} className="h-12 rounded-xl font-display text-base font-bold">
                {saving ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Guardando…
                  </>
                ) : (
                  "Guardar cambios"
                )}
              </Button>
            </>
          )}
        </form>
      </div>
    </AppShell>
  );
}

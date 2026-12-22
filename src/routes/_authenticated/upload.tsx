import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Film, Loader2, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { ALLOWED_VIDEO_TYPES, MAX_CAPTION, validateVideoFile, videoExtension } from "@/lib/video-rules";

export const Route = createFileRoute("/_authenticated/upload")({
  head: () => ({
    meta: [
      { title: "Subir video — Loopa" },
      { name: "description", content: "Sube un video corto a Loopa y compártelo con todos." },
      { property: "og:title", content: "Subir video — Loopa" },
      { property: "og:description", content: "Sube un video corto a Loopa y compártelo con todos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UploadPage,
});

function UploadPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const { data: canUpload } = useQuery({
    queryKey: ["can-upload", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: user.id, _role: "uploader" });
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    if (!picked) return;
    const message = validateVideoFile(picked);
    setProblem(message);
    setFile(message ? null : picked);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file || uploading) return;
    setUploading(true);
    const path = `${user.id}/${crypto.randomUUID()}.${videoExtension(file.type)}`;
    const { error: uploadError } = await supabase.storage
      .from("videos")
      .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (uploadError) {
      setUploading(false);
      toast.error("No se pudo subir el video. Revisa tu conexión e inténtalo de nuevo.");
      return;
    }
    const { error: saveError } = await supabase
      .from("videos")
      .insert({ user_id: user.id, storage_path: path, caption: caption.trim() });
    if (saveError) {
      await supabase.storage.from("videos").remove([path]);
      setUploading(false);
      toast.error("No se pudo publicar el video. Inténtalo de nuevo.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["feed"] });
    await queryClient.invalidateQueries({ queryKey: ["profile"] });
    toast.success("Tu video ya está publicado.");
    await navigate({ to: "/" });
  }

  if (canUpload === false) {
    return (
      <AppShell>
        <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-card text-muted-foreground">
            <Upload className="size-6" aria-hidden="true" />
          </span>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Subidas cerradas por ahora</h1>
          <p className="text-sm text-muted-foreground">
            De momento tu cuenta no puede publicar videos nuevos. Puedes seguir viendo, comentando y dando me gusta.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <form onSubmit={handleSubmit} className="mx-auto flex max-w-md flex-col gap-5 px-4 py-8">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">Subir video</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Mejor en vertical. MP4, MOV o WebM de hasta 50 MB.
            </p>
          </div>

          <input
            ref={inputRef}
            id="video-file"
            type="file"
            accept={ALLOWED_VIDEO_TYPES.join(",")}
            onChange={handleFile}
            className="sr-only"
            aria-label="Archivo de video"
          />

          {previewUrl ? (
            <div className="flex flex-col items-center gap-3">
              <video
                src={previewUrl}
                controls
                muted
                playsInline
                className="aspect-[9/16] w-full max-w-64 rounded-2xl border border-border bg-card object-cover"
              />
              <Button
                type="button"
                variant="secondary"
                className="rounded-xl"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
              >
                <Film aria-hidden="true" />
                Elegir otro video
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-input bg-card p-6 text-center transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Upload className="size-6" aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-bold">Elegir video</span>
              <span className="text-sm text-muted-foreground">Desde tu galería o tus archivos</span>
            </button>
          )}

          {problem ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {problem}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <Label htmlFor="caption">Descripción</Label>
            <Textarea
              id="caption"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              maxLength={MAX_CAPTION}
              rows={3}
              placeholder="Cuenta de qué trata tu video…"
              className="rounded-xl"
            />
            <p className="text-right text-xs text-muted-foreground">
              {caption.length}/{MAX_CAPTION}
            </p>
          </div>

          <Button
            type="submit"
            disabled={!file || uploading}
            className="h-12 rounded-xl font-display text-base font-bold"
          >
            {uploading ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Subiendo…
              </>
            ) : (
              "Publicar"
            )}
          </Button>
        </form>
      </div>
    </AppShell>
  );
}

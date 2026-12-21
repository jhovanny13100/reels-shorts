import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { VideoCard } from "@/components/video-card";
import { useAuth } from "@/hooks/use-auth";
import { deleteVideo, fetchMyLikes, videoOptions } from "@/lib/videos";

export const Route = createFileRoute("/v/$videoId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(videoOptions(params.videoId)),
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Video — Loopa" }, { name: "robots", content: "noindex" }] };
    }
    const title = `Video de @${loaderData.author.username} — Loopa`;
    const description = loaderData.caption || `Mira este video de @${loaderData.author.username} en Loopa.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "video.other" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: VideoPage,
  errorComponent: () => <Message title="No pudimos cargar este video" />,
  notFoundComponent: () => <Message title="Este video ya no existe" />,
});

function Message({ title }: { title: string }) {
  return (
    <AppShell>
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <Link to="/" className="font-semibold text-primary underline-offset-4 hover:underline">
          Ver otros videos
        </Link>
      </div>
    </AppShell>
  );
}

function VideoPage() {
  const { videoId } = Route.useParams();
  const { data: video } = useSuspenseQuery(videoOptions(videoId));
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [muted, setMuted] = useState(true);
  const [deleting, setDeleting] = useState(false);

  const { data: myLikes } = useQuery({
    queryKey: ["my-likes", user?.id, [video.id]],
    queryFn: () => fetchMyLikes(user!.id, [video.id]),
    enabled: !!user,
  });

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteVideo(video);
      queryClient.removeQueries({ queryKey: ["video", video.id] });
      await queryClient.invalidateQueries({ queryKey: ["feed"] });
      await queryClient.invalidateQueries({ queryKey: ["profile", video.author.username] });
      toast.success("Video borrado.");
      await navigate({ to: "/u/$username", params: { username: video.author.username } });
    } catch {
      setDeleting(false);
      toast.error("No se pudo borrar el video. Inténtalo de nuevo.");
    }
  }

  return (
    <AppShell>
      <h1 className="sr-only">Video de @{video.author.username}</h1>
      <div className="flex h-full justify-center md:py-4">
        <div className="relative h-full w-full md:aspect-[9/16] md:w-auto">
          <VideoCard
            video={video}
            liked={!!user && !!myLikes?.includes(video.id)}
            muted={muted}
            onToggleMute={() => setMuted((value) => !value)}
            eager
            className="md:rounded-3xl md:border md:border-border"
          />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
            <Link
              to="/"
              aria-label="Volver al inicio"
              className="flex size-11 items-center justify-center rounded-full bg-background/60 backdrop-blur-sm"
            >
              <ArrowLeft className="size-5" aria-hidden="true" />
            </Link>
            {user?.id === video.userId ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    aria-label="Borrar video"
                    className="flex size-11 items-center justify-center rounded-full bg-background/60 backdrop-blur-sm"
                  >
                    <Trash2 className="size-5" aria-hidden="true" />
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>¿Borrar este video?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Se borrará junto con sus me gusta y comentarios. No se puede deshacer.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction disabled={deleting} onClick={() => void handleDelete()}>
                      Borrar video
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

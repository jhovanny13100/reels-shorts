import { keepPreviousData, useQuery, useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState, type UIEvent } from "react";

import { AppShell } from "@/components/app-shell";
import { Brand } from "@/components/brand";
import { VideoCard } from "@/components/video-card";
import { useAuth } from "@/hooks/use-auth";
import { feedOptions, fetchMyLikes } from "@/lib/videos";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureInfiniteQueryData(feedOptions),
  head: () => ({
    meta: [
      { title: "Loopa — Videos cortos para ver y compartir" },
      {
        name: "description",
        content: "Desliza videos cortos en vertical, da me gusta, comenta y sube los tuyos en Loopa.",
      },
      { property: "og:title", content: "Loopa — Videos cortos para ver y compartir" },
      {
        property: "og:description",
        content: "Desliza videos cortos en vertical, da me gusta, comenta y sube los tuyos en Loopa.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FeedPage,
  errorComponent: FeedError,
  notFoundComponent: () => <FeedMessage title="No encontramos esta página" />,
});

function FeedMessage({ title, text }: { title: string; text?: string }) {
  return (
    <AppShell>
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        {text ? <p className="text-muted-foreground">{text}</p> : null}
      </div>
    </AppShell>
  );
}

function FeedError() {
  return <FeedMessage title="No pudimos cargar los videos" text="Recarga la página para intentarlo de nuevo." />;
}

function FeedPage() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useSuspenseInfiniteQuery(feedOptions);
  const videos = data.pages.flat();
  const ids = videos.map((video) => video.id);
  const { user } = useAuth();
  const [muted, setMuted] = useState(true);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const { data: myLikes } = useQuery({
    queryKey: ["my-likes", user?.id, ids],
    queryFn: () => fetchMyLikes(user!.id, ids),
    enabled: !!user && ids.length > 0,
    placeholderData: keepPreviousData,
  });
  const likedIds = new Set(user ? myLikes : []);

  function loadMoreIfNear(element: HTMLElement) {
    if (!hasNextPage || isFetchingNextPage) return;
    if (element.scrollTop + element.clientHeight * 3 >= element.scrollHeight) void fetchNextPage();
  }

  useEffect(() => {
    if (scrollerRef.current) loadMoreIfNear(scrollerRef.current);
  });

  return (
    <AppShell>
      <h1 className="sr-only">Videos recientes</h1>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-scrim-top p-4 pb-10 md:hidden">
        <Brand className="text-shadow-media" />
      </div>

      {videos.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
          <p className="font-display text-3xl font-extrabold tracking-tight text-balance">
            Aún no hay videos
          </p>
          <p className="max-w-xs text-muted-foreground">
            Sube el primero y aparecerá aquí para que todos lo vean.
          </p>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-display font-bold text-primary-foreground"
          >
            <Plus className="size-5" aria-hidden="true" />
            Subir un video
          </Link>
        </div>
      ) : (
        <div
          ref={scrollerRef}
          onScroll={(event: UIEvent<HTMLDivElement>) => loadMoreIfNear(event.currentTarget)}
          className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto overscroll-contain"
        >
          {videos.map((video, index) => (
            <div key={video.id} className="flex h-full snap-start snap-always justify-center md:py-4">
              <VideoCard
                video={video}
                liked={likedIds.has(video.id)}
                muted={muted}
                onToggleMute={() => setMuted((value) => !value)}
                eager={index === 0}
                className="md:aspect-[9/16] md:w-auto md:rounded-3xl md:border md:border-border"
              />
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Heart, LogOut, Pencil, Plus } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth, useSignOut } from "@/hooks/use-auth";
import { profileOptions } from "@/lib/videos";

const compact = new Intl.NumberFormat("es", { notation: "compact", maximumFractionDigits: 1 });

export const Route = createFileRoute("/u/$username")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(profileOptions(params.username)),
  head: ({ loaderData, params }) => {
    if (!loaderData) {
      return { meta: [{ title: "Perfil — Loopa" }, { name: "robots", content: "noindex" }] };
    }
    const title = `${loaderData.displayName} (@${params.username}) — Loopa`;
    const description = loaderData.bio || `Mira los videos de @${params.username} en Loopa.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: ProfilePage,
  errorComponent: () => <Message title="No pudimos cargar este perfil" />,
  notFoundComponent: () => <Message title="Este perfil no existe" />,
});

function Message({ title }: { title: string }) {
  return (
    <AppShell>
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <Link to="/" className="font-semibold text-primary underline-offset-4 hover:underline">
          Ir al inicio
        </Link>
      </div>
    </AppShell>
  );
}

function ProfilePage() {
  const { username } = Route.useParams();
  const { data: profile } = useSuspenseQuery(profileOptions(username));
  const { user } = useAuth();
  const signOut = useSignOut();
  const isMine = user?.id === profile.id;
  const totalLikes = profile.videos.reduce((sum, video) => sum + video.likeCount, 0);

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-8">
          <header className="flex flex-col items-center gap-3 text-center">
            <UserAvatar name={profile.username} src={profile.avatar} className="size-24 text-3xl" />
            <div className="min-w-0 max-w-full">
              <h1 className="truncate font-display text-2xl font-extrabold tracking-tight">
                {profile.displayName}
              </h1>
              <p className="truncate text-muted-foreground">@{profile.username}</p>
            </div>
            {profile.bio ? <p className="max-w-md text-sm break-words whitespace-pre-wrap">{profile.bio}</p> : null}
            <dl className="flex gap-8 text-sm">
              <div>
                <dd className="font-display text-xl font-bold">{compact.format(profile.videos.length)}</dd>
                <dt className="text-muted-foreground">Videos</dt>
              </div>
              <div>
                <dd className="font-display text-xl font-bold">{compact.format(totalLikes)}</dd>
                <dt className="text-muted-foreground">Me gusta</dt>
              </div>
            </dl>
            {isMine ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild variant="secondary" className="rounded-xl">
                  <Link to="/edit-profile">
                    <Pencil aria-hidden="true" />
                    Editar perfil
                  </Link>
                </Button>
                <Button type="button" variant="outline" className="rounded-xl" onClick={() => void signOut()}>
                  <LogOut aria-hidden="true" />
                  Cerrar sesión
                </Button>
              </div>
            ) : null}
          </header>

          {profile.videos.length === 0 ? (
            <div className="mt-12 flex flex-col items-center gap-4 text-center">
              <p className="text-muted-foreground">
                {isMine ? "Todavía no has subido videos." : "Este perfil todavía no tiene videos."}
              </p>
              {isMine ? (
                <Button asChild className="rounded-xl font-display font-bold">
                  <Link to="/upload">
                    <Plus aria-hidden="true" />
                    Subir mi primer video
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : (
            <ul className="mt-8 grid grid-cols-3 gap-1 sm:gap-2">
              {profile.videos.map((video) => (
                <li key={video.id}>
                  <Link
                    to="/v/$videoId"
                    params={{ videoId: video.id }}
                    aria-label={video.caption ? `Ver video: ${video.caption}` : "Ver video"}
                    className="relative block aspect-[9/16] overflow-hidden rounded-lg bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden sm:rounded-xl"
                  >
                    {video.url ? (
                      <video
                        src={`${video.url}#t=0.1`}
                        muted
                        playsInline
                        preload="metadata"
                        tabIndex={-1}
                        className="pointer-events-none absolute inset-0 size-full object-cover"
                      />
                    ) : null}
                    <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-scrim-bottom p-2 pt-6 text-xs font-semibold text-shadow-media">
                      <Heart className="size-3.5" aria-hidden="true" />
                      {compact.format(video.likeCount)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AppShell>
  );
}

import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, MessageCircle, Play, Share2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { CommentsSheet } from "@/components/comments-sheet";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { setLike, type FeedVideo } from "@/lib/videos";

const compact = new Intl.NumberFormat("es", { notation: "compact", maximumFractionDigits: 1 });

function RailButton({
  label,
  count,
  onClick,
  children,
  pressed,
}: {
  label: string;
  count?: number;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      {...(pressed === undefined ? {} : { "aria-pressed": pressed })}
      onClick={onClick}
      className="flex flex-col items-center gap-1 rounded-xl p-1 text-xs font-semibold text-shadow-media transition-transform focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-90"
    >
      <span className="drop-shadow-media">{children}</span>
      {count === undefined ? null : <span>{compact.format(count)}</span>}
    </button>
  );
}

export function VideoCard({
  video,
  liked: serverLiked,
  muted,
  onToggleMute,
  eager = false,
  className,
}: {
  video: FeedVideo;
  liked: boolean;
  muted: boolean;
  onToggleMute: () => void;
  eager?: boolean;
  className?: string;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const [likeOverride, setLikeOverride] = useState<boolean | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDelta, setCommentDelta] = useState(0);

  const liked = likeOverride ?? serverLiked;
  const likeCount = Math.max(
    0,
    video.likeCount + (likeOverride === null ? 0 : Number(likeOverride) - Number(serverLiked)),
  );
  const commentCount = Math.max(0, video.commentCount + commentDelta);

  // Play only while the card fills most of the screen.
  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          element.play().then(
            () => setPaused(false),
            () => setPaused(true),
          );
        } else {
          element.pause();
          setPaused(false);
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [video.url]);

  function togglePlay() {
    const element = videoRef.current;
    if (!element) return;
    if (element.paused) {
      element.play().then(
        () => setPaused(false),
        () => setPaused(true),
      );
    } else {
      element.pause();
      setPaused(true);
    }
  }

  function askToSignIn(message: string) {
    toast(message, {
      action: { label: "Entrar", onClick: () => void navigate({ to: "/auth" }) },
    });
  }

  async function toggleLike() {
    if (!user) {
      askToSignIn("Inicia sesión para dar me gusta.");
      return;
    }
    const next = !liked;
    const previous = likeOverride;
    setLikeOverride(next);
    try {
      await setLike(video.id, user.id, next);
    } catch {
      setLikeOverride(previous);
      toast.error("No se pudo guardar tu me gusta. Inténtalo de nuevo.");
    }
  }

  async function share() {
    const url = `${window.location.origin}/v/${video.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Video de @${video.author.username}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Enlace copiado.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("No se pudo compartir el enlace.");
    }
  }

  return (
    <article
      className={cn("relative isolate h-full w-full overflow-hidden bg-card", className)}
      aria-label={`Video de @${video.author.username}`}
    >
      {video.url ? (
        <video
          ref={videoRef}
          src={video.url}
          loop
          playsInline
          muted={muted}
          preload={eager ? "auto" : "none"}
          onClick={togglePlay}
          className="absolute inset-0 size-full cursor-pointer object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-muted-foreground">
          Este video no está disponible.
        </div>
      )}

      {paused ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Play className="size-20 fill-foreground/80 text-foreground/80 drop-shadow-media" aria-hidden="true" />
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-scrim-bottom" />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 p-4">
        <div className="pointer-events-auto min-w-0">
          <Link
            to="/u/$username"
            params={{ username: video.author.username }}
            className="inline-flex max-w-full items-center gap-2.5 text-shadow-media"
          >
            <UserAvatar name={video.author.username} src={video.author.avatar} className="shrink-0" />
            <span className="truncate font-display text-base font-bold">@{video.author.username}</span>
          </Link>
          {video.caption ? (
            <p className="mt-2 line-clamp-3 text-sm break-words whitespace-pre-wrap text-shadow-media">
              {video.caption}
            </p>
          ) : null}
        </div>

        <div className="pointer-events-auto flex shrink-0 flex-col items-center gap-3">
          <RailButton
            label={liked ? "Quitar me gusta" : "Me gusta"}
            pressed={liked}
            count={likeCount}
            onClick={() => void toggleLike()}
          >
            <Heart className={cn("size-8", liked && "fill-like text-like")} aria-hidden="true" />
          </RailButton>
          <RailButton label="Comentarios" count={commentCount} onClick={() => setCommentsOpen(true)}>
            <MessageCircle className="size-8" aria-hidden="true" />
          </RailButton>
          <RailButton label="Compartir" onClick={() => void share()}>
            <Share2 className="size-7" aria-hidden="true" />
          </RailButton>
          <RailButton label={muted ? "Activar sonido" : "Silenciar"} onClick={onToggleMute}>
            {muted ? (
              <VolumeX className="size-7" aria-hidden="true" />
            ) : (
              <Volume2 className="size-7" aria-hidden="true" />
            )}
          </RailButton>
        </div>
      </div>

      <CommentsSheet
        videoId={video.id}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
        onCountChange={(delta) => setCommentDelta((value) => value + delta)}
      />
    </article>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Send, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { MAX_COMMENT } from "@/lib/video-rules";
import { fetchComments } from "@/lib/videos";

export function CommentsSheet({
  videoId,
  open,
  onOpenChange,
  onCountChange,
}: {
  videoId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCountChange: (delta: number) => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const key = ["comments", videoId];

  const { data: comments, isPending, isError } = useQuery({
    queryKey: key,
    queryFn: () => fetchComments(videoId),
    enabled: open,
  });

  const post = useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase
        .from("comments")
        .insert({ video_id: videoId, user_id: user!.id, body: text });
      if (error) throw error;
    },
    onSuccess: async () => {
      setBody("");
      onCountChange(1);
      await queryClient.invalidateQueries({ queryKey: key });
    },
    onError: () => toast.error("No se pudo publicar el comentario. Inténtalo de nuevo."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("comments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      onCountChange(-1);
      await queryClient.invalidateQueries({ queryKey: key });
    },
    onError: () => toast.error("No se pudo borrar el comentario."),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || post.isPending) return;
    post.mutate(text);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex h-[70dvh] max-w-xl flex-col gap-0 rounded-t-3xl border-border bg-card p-0"
      >
        <SheetHeader className="border-b border-border p-4">
          <SheetTitle className="font-display">Comentarios</SheetTitle>
          <SheetDescription className="sr-only">Comentarios de este video</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {isPending ? (
            <p className="text-sm text-muted-foreground">Cargando comentarios…</p>
          ) : isError ? (
            <p className="text-sm text-muted-foreground">No se pudieron cargar los comentarios.</p>
          ) : comments.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Todavía no hay comentarios. Escribe el primero.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {comments.map((comment) => (
                <li key={comment.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3">
                  <UserAvatar name={comment.author.username} src={comment.author.avatar} className="size-9" />
                  <div className="min-w-0">
                    <Link
                      to="/u/$username"
                      params={{ username: comment.author.username }}
                      className="text-sm font-semibold text-muted-foreground hover:text-foreground"
                    >
                      @{comment.author.username}
                    </Link>
                    <p className="text-sm break-words whitespace-pre-wrap">{comment.body}</p>
                  </div>
                  {user?.id === comment.userId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Borrar comentario"
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(comment.id)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-border p-3">
          {user ? (
            <form onSubmit={handleSubmit} className="flex gap-2">
              <Input
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={MAX_COMMENT}
                placeholder="Escribe un comentario…"
                aria-label="Escribe un comentario"
                className="h-11 rounded-xl"
              />
              <Button
                type="submit"
                size="icon"
                className="size-11 rounded-xl"
                aria-label="Publicar comentario"
                disabled={!body.trim() || post.isPending}
              >
                <Send aria-hidden="true" />
              </Button>
            </form>
          ) : (
            <Button asChild className="h-11 w-full rounded-xl">
              <Link to="/auth">Inicia sesión para comentar</Link>
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

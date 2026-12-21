import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { pickAvatar, resolveAvatars, signPaths } from "@/lib/media";

export type Author = {
  username: string;
  displayName: string;
  avatar: string | null;
};

export type FeedVideo = {
  id: string;
  userId: string;
  caption: string;
  createdAt: string;
  storagePath: string;
  url: string | null;
  author: Author;
  likeCount: number;
  commentCount: number;
};

export type ProfileData = {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatar: string | null;
  videos: FeedVideo[];
};

export type VideoComment = {
  id: string;
  userId: string;
  body: string;
  createdAt: string;
  author: Author;
};

type RawAuthor = { username: string; display_name: string; avatar_url: string | null };
type RawVideo = {
  id: string;
  user_id: string;
  caption: string;
  created_at: string;
  storage_path: string;
  author: RawAuthor | null;
  likes: { count: number }[];
  comments: { count: number }[];
};

const VIDEO_SELECT =
  "id, user_id, caption, created_at, storage_path, author:profiles!videos_user_id_fkey(username, display_name, avatar_url), likes(count), comments(count)";

const PAGE_SIZE = 8;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toAuthor(raw: RawAuthor | null, avatars: Map<string, string>): Author {
  return {
    username: raw?.username ?? "usuario",
    displayName: raw?.display_name || raw?.username || "Usuario",
    avatar: pickAvatar(raw?.avatar_url ?? null, avatars),
  };
}

async function toFeedVideos(rows: RawVideo[]): Promise<FeedVideo[]> {
  const [links, avatars] = await Promise.all([
    signPaths(
      "videos",
      rows.map((r) => r.storage_path),
    ),
    resolveAvatars(rows.map((r) => r.author?.avatar_url ?? null)),
  ]);
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    caption: r.caption,
    createdAt: r.created_at,
    storagePath: r.storage_path,
    url: links.get(r.storage_path) ?? null,
    author: toAuthor(r.author, avatars),
    likeCount: r.likes[0]?.count ?? 0,
    commentCount: r.comments[0]?.count ?? 0,
  }));
}

async function fetchFeedPage(cursor: string | null): Promise<FeedVideo[]> {
  let query = supabase
    .from("videos")
    .select(VIDEO_SELECT)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE);
  if (cursor) query = query.lt("created_at", cursor);
  const { data, error } = await query;
  if (error) throw error;
  return toFeedVideos(data as unknown as RawVideo[]);
}

export const feedOptions = infiniteQueryOptions({
  queryKey: ["feed"],
  queryFn: ({ pageParam }) => fetchFeedPage(pageParam),
  initialPageParam: null as string | null,
  getNextPageParam: (last) =>
    last.length === PAGE_SIZE ? (last[last.length - 1]?.createdAt ?? undefined) : undefined,
  staleTime: 5 * 60 * 1000,
});

export const videoOptions = (videoId: string) =>
  queryOptions({
    queryKey: ["video", videoId],
    queryFn: async (): Promise<FeedVideo> => {
      if (!UUID.test(videoId)) throw notFound();
      const { data, error } = await supabase
        .from("videos")
        .select(VIDEO_SELECT)
        .eq("id", videoId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      const [video] = await toFeedVideos([data as unknown as RawVideo]);
      if (!video) throw notFound();
      return video;
    },
    staleTime: 5 * 60 * 1000,
  });

export const profileOptions = (username: string) =>
  queryOptions({
    queryKey: ["profile", username],
    queryFn: async (): Promise<ProfileData> => {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, bio, avatar_url")
        .eq("username", username.toLowerCase())
        .maybeSingle();
      if (error) throw error;
      if (!profile) throw notFound();
      const { data: rows, error: videosError } = await supabase
        .from("videos")
        .select(VIDEO_SELECT)
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(60);
      if (videosError) throw videosError;
      const [videos, avatars] = await Promise.all([
        toFeedVideos(rows as unknown as RawVideo[]),
        resolveAvatars([profile.avatar_url]),
      ]);
      return {
        id: profile.id,
        username: profile.username,
        displayName: profile.display_name || profile.username,
        bio: profile.bio,
        avatar: pickAvatar(profile.avatar_url, avatars),
        videos,
      };
    },
    staleTime: 5 * 60 * 1000,
  });

export async function fetchMyLikes(userId: string, videoIds: string[]): Promise<string[]> {
  if (videoIds.length === 0) return [];
  const { data, error } = await supabase
    .from("likes")
    .select("video_id")
    .eq("user_id", userId)
    .in("video_id", videoIds);
  if (error) throw error;
  return data.map((row) => row.video_id);
}

export async function setLike(videoId: string, userId: string, liked: boolean): Promise<void> {
  const { error } = liked
    ? await supabase
        .from("likes")
        .upsert({ video_id: videoId, user_id: userId }, { ignoreDuplicates: true })
    : await supabase.from("likes").delete().eq("video_id", videoId).eq("user_id", userId);
  if (error) throw error;
}

export async function fetchComments(videoId: string): Promise<VideoComment[]> {
  const { data, error } = await supabase
    .from("comments")
    .select(
      "id, user_id, body, created_at, author:profiles!comments_user_id_fkey(username, display_name, avatar_url)",
    )
    .eq("video_id", videoId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  const rows = data as unknown as {
    id: string;
    user_id: string;
    body: string;
    created_at: string;
    author: RawAuthor | null;
  }[];
  const avatars = await resolveAvatars(rows.map((r) => r.author?.avatar_url ?? null));
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    body: r.body,
    createdAt: r.created_at,
    author: toAuthor(r.author, avatars),
  }));
}

export async function deleteVideo(video: { id: string; storagePath: string }): Promise<void> {
  const { error } = await supabase.from("videos").delete().eq("id", video.id);
  if (error) throw error;
  await supabase.storage.from("videos").remove([video.storagePath]);
}

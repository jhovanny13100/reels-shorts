import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { getComments, getFeedPage, getProfile, getVideo } from "@/lib/public-content.functions";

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

const PAGE_SIZE = 8;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USERNAME = /^[a-z0-9_.]{3,30}$/;

export const feedOptions = infiniteQueryOptions({
  queryKey: ["feed"],
  queryFn: ({ pageParam }) => getFeedPage({ data: { cursor: pageParam } }),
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
      const video = await getVideo({ data: { videoId } });
      if (!video) throw notFound();
      return video;
    },
    staleTime: 5 * 60 * 1000,
  });

export const profileOptions = (username: string) =>
  queryOptions({
    queryKey: ["profile", username],
    queryFn: async (): Promise<ProfileData> => {
      const normalized = username.toLowerCase();
      if (!USERNAME.test(normalized)) throw notFound();
      const profile = await getProfile({ data: { username: normalized } });
      if (!profile) throw notFound();
      return profile;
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

export function fetchComments(videoId: string): Promise<VideoComment[]> {
  return getComments({ data: { videoId } });
}

export async function deleteVideo(video: { id: string; storagePath: string }): Promise<void> {
  const { error } = await supabase.from("videos").delete().eq("id", video.id);
  if (error) throw error;
  await supabase.storage.from("videos").remove([video.storagePath]);
}

// Server-only reads of the public content (feed, profiles, videos, comments).
// The tables and stored files are not readable directly by visitors: these helpers
// return only the fields the public pages show, so likes are exposed as counts only.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import type { Author, FeedVideo, ProfileData, VideoComment } from "./videos";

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

export const FEED_PAGE_SIZE = 8;
const LINK_SECONDS = 60 * 60 * 6;

/** Signed links are created against the server address; the browser needs the public one. */
function toBrowserUrl(url: string): string {
  const serverBase = process.env["SUPABASE_URL"]?.replace(/\/+$/, "");
  const publicBase = (
    (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ?? process.env["VITE_SUPABASE_URL"]
  )?.replace(/\/+$/, "");
  if (serverBase && publicBase && serverBase !== publicBase && url.startsWith(`${serverBase}/`)) {
    return publicBase + url.slice(serverBase.length);
  }
  return url;
}

async function signPaths(bucket: "videos" | "avatars", paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths)];
  const links = new Map<string, string>();
  if (unique.length === 0) return links;
  const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrls(unique, LINK_SECONDS);
  if (error) throw error;
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) links.set(item.path, toBrowserUrl(item.signedUrl));
  }
  return links;
}

function isStored(value: string | null): value is string {
  return !!value && !/^https?:\/\//.test(value);
}

function avatarFor(value: string | null, links: Map<string, string>): string | null {
  if (!value) return null;
  return isStored(value) ? (links.get(value) ?? null) : value;
}

function toAuthor(raw: RawAuthor | null, avatars: Map<string, string>): Author {
  return {
    username: raw?.username ?? "usuario",
    displayName: raw?.display_name || raw?.username || "Usuario",
    avatar: avatarFor(raw?.avatar_url ?? null, avatars),
  };
}

async function toFeedVideos(rows: RawVideo[]): Promise<FeedVideo[]> {
  const [links, avatars] = await Promise.all([
    signPaths(
      "videos",
      rows.map((r) => r.storage_path),
    ),
    signPaths("avatars", rows.map((r) => r.author?.avatar_url ?? null).filter(isStored)),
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

export async function readFeedPage(cursor: string | null): Promise<FeedVideo[]> {
  let query = supabaseAdmin
    .from("videos")
    .select(VIDEO_SELECT)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(FEED_PAGE_SIZE);
  if (cursor) query = query.lt("created_at", cursor);
  const { data, error } = await query;
  if (error) throw error;
  return toFeedVideos(data as unknown as RawVideo[]);
}

export async function readVideo(videoId: string): Promise<FeedVideo | null> {
  const { data, error } = await supabaseAdmin
    .from("videos")
    .select(VIDEO_SELECT)
    .eq("id", videoId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [video] = await toFeedVideos([data as unknown as RawVideo]);
  return video ?? null;
}

export async function readProfile(username: string): Promise<ProfileData | null> {
  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url")
    .eq("username", username)
    .maybeSingle();
  if (error) throw error;
  if (!profile) return null;
  const { data: rows, error: videosError } = await supabaseAdmin
    .from("videos")
    .select(VIDEO_SELECT)
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(60);
  if (videosError) throw videosError;
  const [videos, avatars] = await Promise.all([
    toFeedVideos(rows as unknown as RawVideo[]),
    signPaths("avatars", [profile.avatar_url].filter(isStored)),
  ]);
  return {
    id: profile.id,
    username: profile.username,
    displayName: profile.display_name || profile.username,
    bio: profile.bio,
    avatar: avatarFor(profile.avatar_url, avatars),
    videos,
  };
}

export async function readComments(videoId: string): Promise<VideoComment[]> {
  const { data, error } = await supabaseAdmin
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
  const avatars = await signPaths("avatars", rows.map((r) => r.author?.avatar_url ?? null).filter(isStored));
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    body: r.body,
    createdAt: r.created_at,
    author: toAuthor(r.author, avatars),
  }));
}

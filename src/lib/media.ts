import { supabase } from "@/integrations/supabase/client";

// Links to stored files expire; queries refetch well before this.
const LINK_SECONDS = 60 * 60 * 6;

export async function signPaths(
  bucket: "videos" | "avatars",
  paths: string[],
): Promise<Map<string, string>> {
  const unique = [...new Set(paths)];
  const links = new Map<string, string>();
  if (unique.length === 0) return links;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(unique, LINK_SECONDS);
  if (error) throw error;
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) links.set(item.path, item.signedUrl);
  }
  return links;
}

/** A profile photo is either an outside link (from a social sign-in) or a stored file path. */
export function isStoredAvatar(value: string | null): value is string {
  return !!value && !/^https?:\/\//.test(value);
}

export async function resolveAvatars(values: (string | null)[]): Promise<Map<string, string>> {
  return signPaths("avatars", values.filter(isStoredAvatar));
}

export function pickAvatar(value: string | null, links: Map<string, string>): string | null {
  if (!value) return null;
  return isStoredAvatar(value) ? (links.get(value) ?? null) : value;
}

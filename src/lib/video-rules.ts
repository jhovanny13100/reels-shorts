export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const MAX_CAPTION = 300;
export const MAX_COMMENT = 500;

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

/** Returns a message for the person uploading, or null when the file is accepted. */
export function validateVideoFile(file: { type: string; size: number }): string | null {
  if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
    return "Ese archivo no es un video compatible. Usa MP4, MOV o WebM.";
  }
  if (file.size === 0) return "El archivo está vacío.";
  if (file.size > MAX_VIDEO_BYTES) return "El video pesa más de 50 MB. Elige uno más corto.";
  return null;
}

export function videoExtension(type: string): string {
  return EXTENSIONS[type] ?? "mp4";
}

export function normalizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, "")
    .slice(0, 30);
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_.]{3,30}$/.test(username);
}

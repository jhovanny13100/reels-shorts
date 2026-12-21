import { describe, expect, it } from "vitest";

import { isValidUsername, normalizeUsername, validateVideoFile } from "@/lib/video-rules";

const MB = 1024 * 1024;

describe("validateVideoFile", () => {
  it("accepts MP4, MOV and WebM videos up to 50 MB", () => {
    expect(validateVideoFile({ type: "video/mp4", size: 50 * MB })).toBeNull();
    expect(validateVideoFile({ type: "video/quicktime", size: 10 * MB })).toBeNull();
    expect(validateVideoFile({ type: "video/webm", size: 1 })).toBeNull();
  });

  it("rejects videos over 50 MB", () => {
    expect(validateVideoFile({ type: "video/mp4", size: 50 * MB + 1 })).toMatch(/50 MB/);
  });

  it("rejects files that are not videos, and empty files", () => {
    expect(validateVideoFile({ type: "image/png", size: MB })).not.toBeNull();
    expect(validateVideoFile({ type: "video/mp4", size: 0 })).not.toBeNull();
  });
});

describe("usernames", () => {
  it("keeps only lowercase letters, numbers, dots and underscores", () => {
    expect(normalizeUsername("María José!")).toBe("marajos");
    expect(normalizeUsername("Geo_Vany.99")).toBe("geo_vany.99");
  });

  it("requires 3 to 30 characters", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("abc")).toBe(true);
    expect(isValidUsername("a".repeat(31))).toBe(false);
  });
});

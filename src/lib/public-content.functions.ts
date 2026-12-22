import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readComments, readFeedPage, readProfile, readVideo } from "./public-content.server";

// Public by design: anyone may browse the feed. Each function returns only what the
// public pages show, and inputs are validated so they can only be used as lookups.

export const getFeedPage = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ cursor: z.iso.datetime({ offset: true }).nullable() }).parse(d))
  .handler(async ({ data }) => readFeedPage(data.cursor));

export const getVideo = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ videoId: z.uuid() }).parse(d))
  .handler(async ({ data }) => readVideo(data.videoId));

export const getProfile = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z.object({ username: z.string().regex(/^[a-z0-9_.]{3,30}$/) }).parse(d),
  )
  .handler(async ({ data }) => readProfile(data.username));

export const getComments = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ videoId: z.uuid() }).parse(d))
  .handler(async ({ data }) => readComments(data.videoId));

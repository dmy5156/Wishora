import { z } from "zod";
import type { MediaResolver } from "./storage";

export function publishedMedia(slug: string): MediaResolver {
  return async (src) => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || !src.startsWith("media:"))
      return;
    const handle = z.uuid().safeParse(src.slice(6));
    if (!handle.success) return;
    const url = "/api/publications/" + slug + "/media/" + handle.data;
    const result = await fetch(url, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
    });
    if (result.ok && result.headers.get("content-type") === "image/webp")
      return result.blob();
  };
}

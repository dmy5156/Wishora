import { test, expect } from "@playwright/test";
import { publishedMedia } from "../features/invitation/media/published";

test("guest resolver isolates device IDs and retries without credentials", async () => {
  const handle = crypto.randomUUID();
  const resolve = publishedMedia("garden");
  const original = globalThis.fetch;
  let requests = 0;
  try {
    globalThis.fetch = async (url, options) => {
      expect(url).toBe("/api/publications/garden/media/" + handle);
      expect(options).toMatchObject({
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
      });
      if (++requests === 1) return new Response(null, { status: 404 });
      return new Response("photo", {
        headers: { "content-type": "image/webp" },
      });
    };
    for (const id of [
      "local:" + handle,
      "media:../private",
      "https://example.com",
      handle,
    ])
      expect(await resolve(id)).toBeUndefined();
    expect(requests).toBe(0);
    expect(await resolve("media:" + handle)).toBeUndefined();
    expect(await resolve("media:" + handle)).toBeInstanceOf(Blob);
    expect(requests).toBe(2);
  } finally {
    globalThis.fetch = original;
  }
});

test("guest endpoint rejects invalid identifiers and storage parameters", async ({
  request,
}) => {
  const id = crypto.randomUUID();
  for (const path of [
    "bad--slug/media/" + id,
    "garden/media/fake",
    "garden/media/" + id + "?key=private",
  ]) {
    const response = await request.get("/api/publications/" + path);
    expect(response.status()).toBe(404);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.text()).toBe("");
  }
});

import { z } from "zod";

const schema = z.object({
  url: z.url().refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return (
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
    );
  }),
  key: z.string().regex(/^sb_publishable_[A-Za-z0-9_-]+$/),
});

export function readSupabaseEnv(
  url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
) {
  if (!url && !key) return null;
  const parsed = schema.safeParse({ url, key });
  if (!parsed.success)
    throw new Error(
      "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to a valid project URL and publishable key, or leave both empty.",
    );
  return parsed.data;
}

export function requireSupabaseEnv() {
  const env = readSupabaseEnv();
  if (!env)
    throw new Error(
      "Supabase is disabled. Configure both public Supabase variables to use the client.",
    );
  return env;
}

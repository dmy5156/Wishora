import { slugSchema } from "./slug";

// Only configured origins are trusted. Never infer a share target from request headers.
export function siteOrigin(value: string | undefined) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    return null;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:"))
    return null;
  return url.origin;
}

export function invitationUrl(origin: string | null, slug: string | undefined) {
  const site = siteOrigin(origin ?? undefined);
  const id = slugSchema.safeParse(slug);
  return site && id.success ? site + "/i/" + id.data : null;
}

export function whatsAppUrl(message: string, url: string) {
  return (
    "https://wa.me/?text=" +
    encodeURIComponent([message.trim(), url].filter(Boolean).join("\n"))
  );
}

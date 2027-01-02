import { slugSchema } from "../../../../../lib/publications/slug";
import { serverWriter } from "../../../../../lib/supabase/projects";

// Shed bursts before reaching PostgreSQL, including requests for unknown slugs.
// Only slug counts are retained for the current minute on this worker.
const counts = new Map<string, number>();
let minute = 0;
let requests = 0;
function admit(slug: string) {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    minute = now;
    requests = 0;
    counts.clear();
  }
  const count = counts.get(slug) ?? 0;
  if (count >= 120 || requests >= 2400) return false;
  counts.set(slug, count + 1);
  requests++;
  return true;
}

export async function POST(
  request: Request,
  context: RouteContext<"/api/publications/[slug]/view">,
) {
  // Never reveal existence, counters, rate limits or storage errors to guests.
  const empty = new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
  const slug = slugSchema.safeParse((await context.params).slug);
  if (
    !slug.success ||
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("x-wishora") !== "view" ||
    (request.headers.get("content-length") ?? "0") !== "0" ||
    request.headers.has("transfer-encoding") ||
    !admit(slug.data)
  )
    return empty;
  try {
    const { error } = await serverWriter()
      .rpc("record_invitation_view", { requested_slug: slug.data })
      .abortSignal(AbortSignal.timeout(2500));
    if (error) return empty;
  } catch {
    // Best effort. Retrying an ambiguous write could double count.
    return empty;
  }
  return empty;
}

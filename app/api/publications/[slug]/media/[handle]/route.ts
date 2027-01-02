import { z } from "zod";
import { storage } from "../../../../../../lib/media/r2";
import { slugSchema } from "../../../../../../lib/publications/snapshot";
import { serverWriter } from "../../../../../../lib/supabase/projects";

export const dynamic = "force-dynamic";

const paramsSchema = z.object({ slug: slugSchema, handle: z.uuid() });
const asset = z.strictObject({
  object_key: z.string().min(1),
  mime_type: z.enum(["image/jpeg", "image/png", "image/webp"]),
  size_bytes: z.int().positive().max(5242880),
});
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, noimageindex",
};
function missing(status = 404) {
  return new Response(null, { status, headers });
}

export async function GET(
  request: Request,
  context: RouteContext<"/api/publications/[slug]/media/[handle]">,
) {
  const params = paramsSchema.safeParse(await context.params);
  if (!params.success || new URL(request.url).search) return missing();
  try {
    const { data, error } = await serverWriter().rpc(
      "resolve_publication_media",
      {
        requested_slug: params.data.slug,
        requested_handle: params.data.handle,
      },
    );
    if (error) return missing(503);
    if (!data) return missing();
    const bytes = await storage().guestImage(asset.parse(data), request.signal);
    return new Response(new Uint8Array(bytes), {
      headers: { ...headers, "Content-Type": "image/webp" },
    });
  } catch (error) {
    return missing(
      error instanceof Error && error.name === "NoSuchKey" ? 404 : 503,
    );
  }
}

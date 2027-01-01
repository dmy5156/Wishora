import { z } from "zod";
import { createClient } from "../../../lib/supabase/server";
import { readSupabaseEnv } from "../../../lib/supabase/env";
import { serverWriter } from "../../../lib/supabase/projects";
import { storage } from "../../../lib/media/r2";
import { maxImageBytes } from "../../../features/invitation/media/storage";

const location = { account: z.uuid(), project: z.uuid(), reference: z.uuid() };
const schema = z.discriminatedUnion("action", [
  z.strictObject({
    ...location,
    action: z.literal("begin"),
    name: z.string().trim().min(1).max(255),
    size: z.int().positive().max(maxImageBytes),
    type: z.enum(["image/jpeg", "image/png", "image/webp"]),
  }),
  z.strictObject({ ...location, action: z.literal("resolve") }),
  z.strictObject({
    ...location,
    action: z.enum(["finish", "cancel"]),
    asset: z.uuid(),
  }),
]);
function reply(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
function fail(status: number) {
  return reply({ error: status }, status);
}
export async function POST(request: Request) {
  if (
    request.headers.get("x-wishora") !== "studio" ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return fail(403);
  if (!readSupabaseEnv()) return fail(401);
  const db = await createClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) return fail(401);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400);
  const input = parsed.data;
  if (user.id !== input.account) return fail(403);
  const { data: projects, error: unavailable } = await db
    .from("projects")
    .select("id")
    .eq("owner_id", user.id)
    .eq("id", input.project);
  if (unavailable) return fail(503);
  if (!projects.length) return fail(404);
  try {
    if (input.action === "resolve") {
      const { data, error } = await db
        .from("media_assets")
        .select("object_key,size_bytes,mime_type")
        .eq("project_id", input.project)
        .eq("owner_id", user.id)
        .eq("reference_id", input.reference)
        .eq("status", "ready");
      if (error) return fail(503);
      return data.length
        ? reply({ url: await storage().download(data[0]) })
        : fail(404);
    }
    const store = storage();
    const writer = serverWriter();
    if (input.action === "begin") {
      const { data, error } = await writer.rpc("reserve_media", {
        actor: user.id,
        target: input.project,
        reference: input.reference,
        filename: input.name,
        bytes: input.size,
        mime: input.type,
        default_quota: store.quota,
      });
      if (error)
        return fail(
          error.code === "P0001" ? 413 : error.code === "P0002" ? 409 : 503,
        );
      if (data.status === "ready") return reply({ ready: true });
      try {
        return reply({ asset: data.id, url: await store.upload(data) });
      } catch {
        await writer
          .from("media_assets")
          .update({ status: "failed" })
          .eq("id", data.id)
          .eq("status", "pending");
        return fail(503);
      }
    }
    // Claim the attempt once. A retry uses a fresh asset ID and staging key.
    const { data: assets, error: claimError } = await writer
      .from("media_assets")
      .update({ verifying_at: new Date().toISOString() })
      .eq("owner_id", user.id)
      .eq("project_id", input.project)
      .eq("reference_id", input.reference)
      .eq("id", input.asset)
      .eq("status", "pending")
      .is("verifying_at", null)
      .select();
    if (claimError) return fail(503);
    if (!assets.length) return fail(409);
    const asset = assets[0];
    let verified = false;
    try {
      if (input.action === "finish") {
        await store.verify(asset);
        verified = true;
      }
    } catch {
      verified = false;
    }
    const result = await writer
      .from("media_assets")
      .update({ status: verified ? "ready" : "failed" })
      .eq("id", asset.id)
      .eq("status", "pending")
      .select("id");
    try {
      await store.removePending(asset);
    } catch {
      console.warn("Staging cleanup deferred to bucket lifecycle", asset.id);
    }
    if (result.error || !result.data.length) return fail(503);
    return verified || input.action === "cancel"
      ? reply({ ready: verified })
      : fail(422);
  } catch {
    return fail(503);
  }
}

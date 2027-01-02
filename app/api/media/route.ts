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
  z.strictObject({ ...location, action: z.literal("delete"), asset: z.uuid() }),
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
        .select("id")
        .eq("project_id", input.project)
        .eq("owner_id", user.id)
        .eq("reference_id", input.reference)
        .eq("status", "ready");
      if (error) return fail(503);
      return data.length
        ? reply({ url: "/api/media?asset=" + data[0].id })
        : fail(404);
    }
    const store = storage();
    const writer = serverWriter();
    if (input.action === "delete") {
      const { data: key, error } = await writer.rpc("remove_unused_media", {
        actor: user.id,
        target: input.project,
        asset: input.asset,
      });
      if (error) return fail(503);
      if (!key) return fail(409);
      try {
        await store.remove(key);
      } catch {
        console.warn("Orphan cleanup required for asset", input.asset);
        return reply({ cleanupPending: true }, 202);
      }
      return reply({ deleted: true });
    }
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
    return await complete(writer, store, user.id, input);
  } catch {
    return fail(503);
  }
}

async function complete(
  writer: ReturnType<typeof serverWriter>,
  store: ReturnType<typeof storage>,
  owner: string,
  input: {
    reference: string;
    project: string;
    asset: string;
    action: "finish" | "cancel";
  },
  bytes?: Uint8Array,
) {
  // Claim the attempt once. A retry uses a fresh asset ID and staging key.
  const { data: assets, error: claimError } = await writer
    .from("media_assets")
    .update({ verifying_at: new Date().toISOString() })
    .eq("owner_id", owner)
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
      if (bytes) await store.stage(asset, bytes);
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
}

// Keep the signed read and the permanent key entirely server-side.
async function libraryAsset(request: Request, status: "ready" | "failed") {
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("asset"));
  if (!id.success || !readSupabaseEnv()) return null;
  const db = await createClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) return null;
  const { data } = await db
    .from("media_assets")
    .select(
      "id,owner_id,project_id,reference_id,original_filename,mime_type,size_bytes",
    )
    .eq("owner_id", user.id)
    .eq("id", id.data)
    .eq("status", status)
    .maybeSingle();
  return data;
}

export async function GET(request: Request) {
  try {
    const row = await libraryAsset(request, "ready");
    if (!row) return fail(404);
    const { data } = await serverWriter()
      .from("media_assets")
      .select("object_key,size_bytes,mime_type")
      .eq("id", row.id)
      .eq("owner_id", row.owner_id)
      .eq("status", "ready")
      .maybeSingle();
    if (!data) return fail(404);
    const store = storage();
    for (let i = 0; i < 2; i++) {
      const response = await fetch(await store.download(data), {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok)
        return new Response(response.body, {
          headers: {
            "Content-Type": data.mime_type,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Cross-Origin-Resource-Policy": "same-origin",
          },
        });
      await response.body?.cancel();
      if (response.status !== 401 && response.status !== 403) break;
    }
  } catch {
    return fail(503);
  }
  return fail(502);
}

// A retry can only reuse an owned failed attempt and its original metadata.
export async function PUT(request: Request) {
  if (request.headers.get("x-wishora") !== "studio") return fail(403);
  try {
    const row = await libraryAsset(request, "failed");
    if (!row) return fail(404);
    if (
      row.size_bytes > maxImageBytes ||
      request.headers.get("content-type") !== row.mime_type ||
      Number(request.headers.get("content-length")) !== row.size_bytes
    )
      return fail(400);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length !== row.size_bytes) return fail(400);
    const store = storage(),
      writer = serverWriter();
    const { data, error } = await writer.rpc("reserve_media", {
      actor: row.owner_id,
      target: row.project_id,
      reference: row.reference_id,
      filename: row.original_filename,
      mime: row.mime_type,
      bytes: row.size_bytes,
      default_quota: store.quota,
    });
    if (error)
      return fail(
        error.code === "P0001" ? 413 : error.code === "P0002" ? 409 : 503,
      );
    if (data.status === "ready") return reply({ ready: true });
    return await complete(
      writer,
      store,
      row.owner_id,
      {
        project: row.project_id,
        reference: row.reference_id,
        asset: data.id,
        action: "finish",
      },
      bytes,
    );
  } catch {
    return fail(503);
  }
}

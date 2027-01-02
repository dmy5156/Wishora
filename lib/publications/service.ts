import "server-only";
import { siteOrigin } from "./sharing";
import { z } from "zod";
import { isDeepStrictEqual } from "node:util";
import { createClient } from "../supabase/server";
import { serverWriter } from "../supabase/projects";
import { readSupabaseEnv } from "../supabase/env";
import { configurationSchema } from "../../components/editor/persistence";
import { storage } from "../media/r2";
import {
  slugSchema,
  change,
  guestResponse,
  operation,
  projectSnapshot,
} from "./snapshot";
import type { Json } from "../supabase/database.types";

class Failure extends Error {
  constructor(readonly status: number) {
    super("Publication request failed");
  }
}
export function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}
export function failure(error: unknown) {
  const status =
    error instanceof Failure
      ? error.status
      : error instanceof z.ZodError
        ? 422
        : 503;
  return reply({ error: status }, status);
}
function databaseFailure(code: string) {
  if (code === "42501") throw new Failure(404);
  if (["P0001", "23505"].includes(code)) throw new Failure(409);
  if (["22023", "23514", "22P02"].includes(code)) throw new Failure(422);
  throw new Failure(503);
}

// One verified boundary for all owner actions. Future entitlement policy belongs
// here for publication only. Revocation must always remain available to owners.
async function authorizePublication(
  project: string,
  action: "inspect" | "publish" | "unpublish",
  account?: string,
) {
  if (!readSupabaseEnv()) throw new Failure(401);
  const db = await createClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) throw new Failure(401);
  if (account && account !== user.id) throw new Failure(403);
  const { data, error: unavailable } = await db
    .from("projects")
    .select("id,config,revision,status")
    .eq("id", project)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (unavailable) throw new Failure(503);
  if (!data) throw new Failure(404);
  if (action === "publish" && data.status !== "draft") throw new Failure(409);
  return {
    actor: user.id,
    target: project,
    draft: data,
    writer: serverWriter(),
  };
}
const state = z.strictObject({
  generation: z.int(),
  status: z.enum(["never", "published", "unpublished"]),
  slug: z.string().optional(),
  revision: z.int().nullish(),
  version: z.int().nullish(),
});
const review = z.strictObject({
  state,
  history: z.array(
    z.strictObject({
      version: z.int().positive(),
      revision: z.int().positive(),
      created: z.string(),
    }),
  ),
});

export async function publicationReview(
  project: string,
  candidate: string | null,
) {
  const { actor, target, writer, draft } = await authorizePublication(
    z.uuid().parse(project),
    "inspect",
  );
  const { data, error } = await writer.rpc("publication_review", {
    actor,
    target,
    ...(candidate === null ? {} : { candidate: slugSchema.parse(candidate) }),
  });
  if (error) databaseFailure(error.code);
  if (candidate !== null)
    return z.strictObject({ available: z.boolean() }).parse(data);
  let readiness = "";
  try {
    if (draft.status !== "draft")
      readiness = "This project cannot be published.";
    else await prepare(draft.config, actor, target, writer);
  } catch (error) {
    readiness =
      error instanceof z.ZodError
        ? "Check the configuration and enable at least one section in Studio."
        : error instanceof Failure && error.status === 422
          ? "Photo uploads incomplete. Finish uploads in Studio."
          : "Photo verification unavailable. Retry before publishing.";
  }
  return {
    ...review.parse(data),
    origin: siteOrigin(process.env.SITE_URL),
    revision: draft.revision,
    readiness,
  };
}
export type Review = z.infer<typeof review> & {
  origin: string | null;
  revision: number;
  readiness: string;
};
export async function ownerState(project: string) {
  const { actor, target, writer } = await authorizePublication(
    z.uuid().parse(project),
    "inspect",
  );
  const { data, error } = await writer.rpc("publication_state", {
    actor,
    target,
  });
  if (error) databaseFailure(error.code);
  return state.parse(data);
}
async function prepare(
  config: Json,
  actor: string,
  target: string,
  writer: ReturnType<typeof serverWriter>,
) {
  const {
    config: snapshot,
    references,
    handles,
  } = projectSnapshot(configurationSchema.parse(config));
  const approvals: { asset: string; reference: string; handle: string }[] = [];
  if (references.size) {
    const store = storage();
    const refs = [...references];
    for (let i = 0; i < refs.length; i += 8) {
      const batch = refs.slice(i, i + 8);
      const { data, error } = await writer
        .from("media_assets")
        .select("id,reference_id,object_key,size_bytes,mime_type")
        .eq("project_id", target)
        .eq("owner_id", actor)
        .eq("status", "ready")
        .in("reference_id", batch);
      if (error) throw new Failure(503);
      if (data.length !== batch.length) throw new Failure(422);
      await Promise.all(
        data.map(async (asset) => {
          await store.checkReady(asset);
          const handle = handles.get(asset.reference_id);
          if (handle)
            approvals.push({
              asset: asset.id,
              reference: asset.reference_id,
              handle,
            });
        }),
      );
    }
  }
  return { snapshot, approvals };
}
export async function changePublication(input: unknown) {
  const { account, projectId, requestId, ...command } = change.parse(input);
  const { actor, target, draft, writer } = await authorizePublication(
    projectId,
    command.action,
    account,
  );
  const scope = { actor, target, request_id: requestId };
  // Replays need no storage access, even after a newer edit or an unpublish.
  const prior = await writer.rpc("publication_state", scope);
  if (prior.error) databaseFailure(prior.error.code);
  const replay = z
    .object({ prior: operation, receipt: state })
    .safeParse(prior.data);
  if (replay.success) {
    if (!isDeepStrictEqual(replay.data.prior, command)) throw new Failure(409);
    return replay.data.receipt;
  }
  if (
    draft.revision !== command.expectedRevision ||
    state.parse(prior.data).generation !== command.expectedGeneration
  )
    throw new Failure(409);
  const prepared =
    command.action === "publish"
      ? await prepare(draft.config, actor, target, writer)
      : { snapshot: null, approvals: [] };
  const { data, error } = await writer.rpc("change_publication", {
    ...scope,
    command,
    ...prepared,
  });
  if (error) databaseFailure(error.code);
  return state.parse(data);
}
export async function readPublication(slug: string) {
  if (!readSupabaseEnv()) return null;
  const { data, error } = await serverWriter().rpc("read_publication", {
    requested_slug: slug,
  });
  if (error) throw new Failure(503);
  if (!data) return null;
  const checked = guestResponse.safeParse(data);
  if (!checked.success) throw new Failure(503);
  return checked.data;
}

import { z } from "zod";
import { readSupabaseEnv } from "../../../lib/supabase/env";
import { createClient } from "../../../lib/supabase/server";
import { saveProject } from "../../../lib/supabase/projects";
import {
  command,
  cloudProject,
  duplicateConfig,
} from "../../../lib/supabase/cloud";
import { catalog } from "../../../lib/supabase/catalog";

function fail(status: number) {
  return Response.json({ error: status }, { status });
}

export async function POST(request: Request) {
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("x-wishora") !== "studio"
  )
    return fail(403);
  if (!readSupabaseEnv()) return fail(401);
  const session = await createClient();
  const {
    data: { user },
    error,
  } = await session.auth.getUser();
  if (error || !user) return fail(401);
  const parsed = z
    .strictObject({ account: z.string(), command })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400);
  if (user.id !== parsed.data.account) return fail(403);
  const input = parsed.data.command;
  try {
    if (input.action === "delete") {
      const { data, error } = await session
        .from("projects")
        .delete()
        .eq("owner_id", user.id)
        .eq("id", input.id)
        .eq("revision", input.revision)
        .select("id");
      if (error) return fail(error.code === "23503" ? 423 : 503);
      return data.length === 1 ? Response.json({ deleted: true }) : fail(409);
    }
    let save;
    if (
      input.action === "duplicate" ||
      input.action === "rename" ||
      input.action === "preview"
    ) {
      const { data, error } = await session
        .from("projects")
        .select("id,title,revision,config")
        .eq("owner_id", user.id)
        .eq("id", input.id)
        .eq("revision", input.revision);
      if (error) return fail(503);
      if (!data.length) return fail(409);
      const source = cloudProject.parse(data[0]);
      if (input.action === "preview")
        return Response.json(source, {
          headers: { "Cache-Control": "private, no-store" },
        });
      save =
        input.action === "rename"
          ? {
              title: input.title,
              config: source.config,
              projectId: source.id,
              expectedRevision: source.revision,
            }
          : {
              title: source.title.slice(0, 73) + " (copy)",
              config: duplicateConfig(source.config),
              expectedRevision: 0,
            };
    } else if (input.action === "create") {
      const config = (await catalog()).find(
        ({ template }) => template.metadata.id === input.templateId,
      )?.template;
      if (!config) return fail(400);
      save = { title: config.metadata.title, config, expectedRevision: 0 };
    } else {
      save = {
        title: input.title,
        config: input.config,
        ...(input.action === "update"
          ? { projectId: input.id, expectedRevision: input.revision }
          : { expectedRevision: 0 }),
      };
    }
    const row = await saveProject(save, user.id);
    return Response.json(cloudProject.parse(row));
  } catch (error) {
    return fail(
      error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P0001"
        ? 409
        : 503,
    );
  }
}

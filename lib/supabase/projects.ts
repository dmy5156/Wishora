import "server-only";
import { createClient as createWriter } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { requireSupabaseEnv } from "./env";
import { projectInput } from "./project-input";
import { createClient } from "./server";

// This is deliberately not an exported Server Action. Only the server can
// supply the verified actor to the RPC. Never reuse a user's cookie client here.
export async function saveProject(input: unknown, expectedUser: string) {
  const session = await createClient();
  const { data, error } = await session.auth.getUser();
  if (error || !data.user || data.user.id !== expectedUser)
    throw new Error("Authentication required");
  const project = projectInput.parse(input);
  const writer = serverWriter();
  const result = await writer.rpc("save_project", {
    actor: data.user.id,
    project_title: project.title,
    document: project.config,
    expected_revision: project.expectedRevision,
    target_id: project.projectId,
  });
  if (result.error) throw result.error;
  return result.data;
}

export function serverWriter() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret?.startsWith("sb_secret_"))
    throw new Error("Cloud writes require a server Supabase secret key");
  return createWriter<Database>(requireSupabaseEnv().url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

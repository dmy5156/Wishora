import { selection } from "../../../lib/supabase/selection";
import { redirect } from "next/navigation";
import { readSupabaseEnv } from "../../../lib/supabase/env";
import { createClient } from "../../../lib/supabase/server";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const template = selection(params.get("template"));
  const code = params.get("code");
  const recovery = params.get("flow") === "recovery";
  if (code && !params.has("error") && readSupabaseEnv()) {
    const client = await createClient("writable");
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error && data.session)
      redirect(
        recovery
          ? "/reset-password"
          : template
            ? "/templates/" + template
            : "/dashboard",
      );
  }
  redirect(
    recovery
      ? "/forgot-password?expired=1"
      : "/login?expired=1" + (template ? "&template=" + template : ""),
  );
}

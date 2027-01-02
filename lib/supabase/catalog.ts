import "server-only";
import { cache } from "react";
import { isDeepStrictEqual } from "node:util";
import { registry } from "../../features/invitation/templates/registry";
import { readSupabaseEnv } from "./env";
import { createClient } from "./server";

// The registry owns design identity and defaults. Supabase owns listing
// visibility, marketing copy and tier. Never merge a stale seed into a design.
export const catalog = cache(async () => {
  const designs = registry.templates;
  if (!readSupabaseEnv())
    return designs.map((template) => ({
      template,
      premium: false,
      description: null,
    }));
  const db = await createClient();
  const { data, error } = await db
    .from("templates")
    .select(
      "id,slug,name,occasion_type,description,is_premium,default_config,schema_version",
    )
    .eq("is_active", true);
  if (error) throw new Error("Template catalog unavailable");
  return designs.flatMap((template) => {
    const row = data.find((item) => item.id === template.metadata.id);
    if (!row) return [];
    if (
      row.slug !== row.id ||
      row.name !== template.metadata.title ||
      row.occasion_type !== template.occasion ||
      row.schema_version !== template.schemaVersion ||
      !isDeepStrictEqual(row.default_config, template)
    ) {
      console.error("Template catalog mismatch", row.id);
      return [];
    }
    return [
      { template, premium: row.is_premium, description: row.description },
    ];
  });
});

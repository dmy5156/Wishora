import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { requireSupabaseEnv } from "./env";

// Server Components can only read cookies. Proxy handles refresh before rendering.
// Use writable mode only in a Server Action or Route Handler.
export async function createClient(mode: "readonly" | "writable" = "readonly") {
  const { url, key } = requireSupabaseEnv();
  const store = await cookies();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(changes) {
        if (mode === "readonly") return;
        for (const { name, value, options } of changes)
          store.set(name, value, options);
      },
    },
  });
}

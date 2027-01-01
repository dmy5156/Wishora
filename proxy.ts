import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./lib/supabase/database.types";
import { readSupabaseEnv } from "./lib/supabase/env";

export async function proxy(request: NextRequest) {
  const env = readSupabaseEnv();
  if (!env) return NextResponse.next();

  const updates: Parameters<SetAllCookies>[0] = [];
  const headers = new Headers();
  const client = createServerClient<Database>(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes, cacheHeaders) {
        for (const { name, value } of changes) request.cookies.set(name, value);
        updates.push(...changes);
        for (const [name, value] of Object.entries(cacheHeaders))
          headers.set(name, value);
      },
    },
  });
  // Refresh and verify if present. The landing page and Studio stay public.
  await client.auth.getClaims();
  const response = NextResponse.next({ request: { headers: request.headers } });
  for (const { name, value, options } of updates)
    response.cookies.set(name, value, options);
  headers.forEach((value, name) => response.headers.set(name, value));
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2)$).*)",
  ],
};

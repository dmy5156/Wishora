import "server-only";
import { redirect } from "next/navigation";
import { readSupabaseEnv } from "./env";
import { createClient } from "./server";

export async function requireUser() {
  if (readSupabaseEnv()) {
    const client = await createClient();
    const { data, error } = await client.auth.getUser();
    if (!error && data.user) return data.user;
  }
  redirect("/login");
}

// Email links must use the deployment's configured origin, never a supplied Host.
export function callbackUrl(recovery: boolean) {
  const origin =
    process.env.SITE_URL ||
    (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
  if (!URL.canParse(origin)) return null;
  const url = new URL(origin);
  if (
    url.protocol !== "https:" &&
    !(
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
  )
    return null;
  return url.origin + "/auth/callback" + (recovery ? "?flow=recovery" : "");
}

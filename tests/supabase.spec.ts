import { test, expect } from "@playwright/test";
import { NextRequest } from "next/server";
import { readSupabaseEnv } from "../lib/supabase/env";
import { proxy } from "../proxy";

const url = "https://wishora.invalid";
const key = "sb_publishable_test_only";

test("Supabase is optional and only accepts a complete public configuration", () => {
  expect(readSupabaseEnv("", "")).toBeNull();
  expect(readSupabaseEnv(url, key)).toEqual({ url, key });
  expect(readSupabaseEnv("http://127.0.0.1:54321", key)).toBeTruthy();
  for (const [endpoint, credential] of [
    [url, ""],
    ["", key],
    ["invalid", key],
    ["http://example.com", key],
    [url, "sb_secret_test_only"],
    [url, "legacy.jwt.value"],
  ]) {
    expect(() => readSupabaseEnv(endpoint, credential)).toThrow(
      /NEXT_PUBLIC_SUPABASE/,
    );
  }
});

test("anonymous requests stay public and expired cookies are cleared on rejected refresh", async () => {
  const original = globalThis.fetch;
  const saved: Record<string, string | undefined> = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
  const calls: string[] = [];
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;
    globalThis.fetch = async (input) => {
      calls.push(String(input));
      return Response.json(
        { code: "refresh_token_not_found", message: "No session" },
        { status: 400 },
      );
    };
    const guest = await proxy(new NextRequest("https://app.invalid/studio"));
    expect(guest.status).toBe(200);
    expect(calls).toEqual([]);
    const session = Buffer.from(
      JSON.stringify({
        access_token: "expired",
        refresh_token: "fixture",
        expires_at: 1,
      }),
    ).toString("base64url");
    const name = "sb-wishora-auth-token";
    const request = new NextRequest("https://app.invalid/studio", {
      headers: { cookie: name + "=base64-" + session },
    });
    const response = await proxy(request);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("/auth/v1/token");
    expect(request.cookies.get(name)?.value).toBe("");
    expect(response.cookies.get(name)?.maxAge).toBe(0);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-middleware-request-cookie")).not.toContain(
      session,
    );
  } finally {
    globalThis.fetch = original;
    for (const variable of [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ]) {
      if (saved[variable] === undefined) delete process.env[variable];
      else process.env[variable] = saved[variable];
    }
  }
});

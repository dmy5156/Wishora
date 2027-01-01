import { defineConfig } from "@playwright/test";
export default defineConfig({
  webServer: [
    { command: "node tests/fixtures/auth.mjs", url: "http://127.0.0.1:3142" },
    {
      env: {
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3142",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_only",
        SUPABASE_SECRET_KEY: "sb_secret_test_only",
        SITE_URL: "http://localhost:3100",
      },
      command: "npm run dev -- --port 3100",
      url: "http://localhost:3100",
      timeout: 120000,
    },
  ],
  use: {
    baseURL: "http://localhost:3100",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 } } },
  ],
});

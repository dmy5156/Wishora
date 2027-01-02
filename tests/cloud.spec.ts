import { test, expect, type Page } from "@playwright/test";
import { registry } from "../features/invitation/templates/registry";
import { duplicateConfig } from "../lib/supabase/cloud";
test.setTimeout(90000);
const title = (page: Page) => page.getByLabel("Project title");
const status = (page: Page) => page.locator(".history [role=status]");
async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("guest@example.com");
  await page.getByLabel("Password").fill("mock-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/dashboard$/);
}
async function create(page: Page) {
  await login(page);
  await page.getByLabel("Starting template").selectOption("evergreen");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(title(page)).toHaveValue("Evergreen", { timeout: 20000 });
}
test("cloud mock: authentication and account binding", async ({ page }) => {
  const params = {
    headers: { "x-wishora": "studio" },
    data: {
      account: "other",
      command: { action: "create", templateId: "evergreen" },
    },
  };
  expect((await page.request.post("/api/projects", params)).status()).toBe(401);
  await page.goto("/studio/11111111-1111-4111-8111-111111111111");
  await expect(page).toHaveURL(/login$/);
  await login(page);
  expect((await page.request.post("/api/projects", params)).status()).toBe(403);
});
test("cloud mock: create, debounce rename and edits, reload, duplicate and delete", async ({
  page,
}, info) => {
  await create(page);
  const name = "Cloud " + info.project.name;
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/projects")) calls++;
  });
  await title(page).fill("Intermediate");
  await title(page).fill(name);
  await expect(status(page)).toHaveText("Saved", { timeout: 10000 });
  expect(calls).toBe(1);
  await page.reload();
  await expect(title(page)).toHaveValue(name);
  const mobile = info.project.name === "mobile";
  const sections = page.getByRole("button", { name: "Sections", exact: true });
  if (mobile) await sections.click();
  await page.getByRole("button", { name: "Amalfi Coast" }).click();
  await expect(status(page)).toHaveText("Saved");
  await page.reload();
  if (mobile) await sections.click();
  await expect(
    page.getByRole("button", { name: "Amalfi Coast" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  const row = page.getByRole("link", { name, exact: true }).locator("..");
  await row.getByText("Duplicate").click();
  await expect(title(page)).toHaveValue(name + " (copy)");
  await page.goto("/dashboard");
  const copy = page.getByRole("link", { name: name + " (copy)" });
  page.once("dialog", (d) => d.accept());
  // Wait for the post-delete dashboard reload before asserting on its links.
  const refreshed = page.waitForEvent("framenavigated", {
    predicate: (frame) => frame === page.mainFrame(),
  });
  await copy.locator("..").getByText("Delete").click();
  await refreshed;
  await expect(copy).toHaveCount(0);
  await expect(row).toBeVisible();
});
test("cloud mock: explicit migration, network failure and recovery", async ({
  page,
}) => {
  await page.goto("/studio");
  await title(page).fill("Local keepsake");
  await expect(status(page)).toHaveText("Saved");
  await login(page);
  await page.getByText("Copy local draft to cloud").click();
  await expect(title(page)).toHaveValue("Local keepsake");
  await page.context().setOffline(true);
  await title(page).fill("Offline edits");
  await expect(status(page)).toHaveText("Offline");
  await page.context().setOffline(false);
  await expect(status(page)).toHaveText("Saved");
  await page.route("**/api/projects", (r) => r.abort());
  await title(page).fill("Recovered edits");
  await expect(status(page)).toHaveText("Save error");
  await page.unroute("**/api/projects");
  await page.reload();
  await page.getByRole("button", { name: /Recover Recovered edits/ }).click();
  await expect(status(page)).toHaveText("Saved");
  await page.reload();
  await expect(title(page)).toHaveValue("Recovered edits");
  await page.goto("/studio");
  await expect(title(page)).toHaveValue("Local keepsake");
});
test("cloud mock: stale tab can save a copy without overwriting", async ({
  page,
  context,
}) => {
  await create(page);
  const url = page.url();
  const other = await context.newPage();
  await other.goto(url);
  await expect(title(other)).toHaveValue("Evergreen");
  await title(page).fill("Winner");
  await expect(status(page)).toHaveText("Saved");
  await title(other).fill("Second edit");
  await expect(status(other)).toHaveText("Conflict");
  await other.getByText("Save as new project").click();
  await expect(other).not.toHaveURL(url);
  await expect(title(other)).toHaveValue("Second edit");
  await page.reload();
  await expect(title(page)).toHaveValue("Winner");
});
test("duplicating strips device photo references including section overrides", () => {
  const source = structuredClone(registry.templates[0]);
  source.content.photos = [
    { src: "local:11111111-1111-4111-8111-111111111111", alt: "local" },
    { src: "/lake.webp", alt: "art" },
  ];
  source.sections[0].overrides = { photos: source.content.photos };
  const copy = duplicateConfig(source);
  expect(JSON.stringify(copy)).not.toContain("local:");
  expect(copy.content.photos).toHaveLength(1);
  expect(source.content.photos).toHaveLength(2);
});

import { test, expect, type Page } from "@playwright/test";
import { registry } from "../features/invitation/templates/registry";
test.setTimeout(90000);
async function login(page: Page, name: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(name + "@example.com");
  await page.getByLabel("Password").fill("mock-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15000 });
}
test("private dashboard pages and media endpoints deny anonymous and foreign access", async ({
  page,
}) => {
  for (const path of ["settings", "media"]) {
    await page.goto("/dashboard/" + path);
    await expect(page).toHaveURL(/\/login$/);
  }
  const asset = crypto.randomUUID();
  const endpoint = "/api/media?asset=" + asset;
  expect((await page.request.get(endpoint)).status()).toBe(404);
  await login(page, "guest");
  expect((await page.request.get(endpoint)).status()).toBe(404);
  expect(
    (
      await page.request.put(endpoint, { headers: { "x-wishora": "studio" } })
    ).status(),
  ).toBe(404);
  expect(
    (
      await page.request.post("/api/media", {
        headers: { "x-wishora": "studio" },
        data: {
          action: "delete",
          account: crypto.randomUUID(),
          project: crypto.randomUUID(),
          reference: crypto.randomUUID(),
          asset,
        },
      })
    ).status(),
  ).toBe(403);
});
test("mock profile validates and persists name, password requires current credentials", async ({
  page,
}) => {
  await login(page, "empty");
  await page
    .getByRole("navigation", { name: "Dashboard" })
    .getByText("Settings")
    .click();
  await expect(page.getByText("empty@example.com · Verified")).toBeVisible();
  const name = page.getByLabel("Display name");
  await name.fill("  ");
  await page.getByText("Save name").click();
  await expect(page.getByText("Enter a valid display name.")).toBeVisible();
  await name.fill("Jo Taylor");
  await page.getByText("Save name").click();
  await expect(page.getByText("Display name saved.")).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue("Jo Taylor");
  await page.getByLabel("Current password").fill("incorrect");
  await page.getByLabel("New password").fill("mock-different");
  await page.getByLabel("Confirm password").fill("mock-different");
  await page.getByText("Update password").click();
  await expect(
    page.getByText("Could not verify your current password."),
  ).toBeVisible();
  await page.getByRole("main").getByText("Sign out").click();
  await expect(page).toHaveURL(/login$/);
});
test("mock owner library filters and recovers previews without storage keys", async ({
  page,
}) => {
  await page.request.post("http://127.0.0.1:3142/fixtures/library", {
    data: registry.get("evergreen"),
  });
  await login(page, "library");
  let count = 0;
  await page.route("**/api/media?asset=*", (route) =>
    ++count === 1
      ? route.fulfill({ status: 403 })
      : route.fulfill({ path: "public/lake.webp", contentType: "image/webp" }),
  );
  await page
    .getByRole("navigation", { name: "Dashboard" })
    .getByText("Media")
    .click();
  await expect(
    page.getByText("3 MiB of 20 MiB used", { exact: false }),
  ).toBeVisible();
  await page.getByText("Reload preview").click();
  await expect(page.getByRole("img", { name: "ready.png" })).toBeVisible();
  await expect(page.locator("article")).toHaveCount(2);
  await page.getByLabel("Search media").fill("pending.png");
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.getByText("Delete")).toHaveCount(0);
  await page.getByLabel("Search media").fill("");
  await page.getByRole("combobox", { name: "Status" }).selectOption("ready");
  await expect(page.locator("article")).toHaveCount(1);
  await page.route("**/api/media", (route) => route.fulfill({ status: 409 }));
  page.once("dialog", (d) => d.accept());
  await page.getByText("Delete").click();
  await expect(page.getByText(/Protected by an invitation/)).toBeVisible();
});

import { test, expect } from "@playwright/test";
import { registry } from "../features/invitation/templates/registry";
import { projectSnapshot } from "../lib/publications/snapshot";

test("mock analytics: previews, failed recording, visible visits and invalid publications", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const slug = crypto.randomUUID();
  const path = "/i/" + slug;
  const api = "/api/publications/" + slug + "/view";
  const fixture = "http://127.0.0.1:3142/fixtures/";
  const { config } = projectSnapshot(registry.get("evergreen"));
  const count = async () =>
    (await request.post(fixture + "views", { data: { slug } })).json();
  await request.post(fixture + "release", {
    data: { slug, release: { config, media: [] } },
  });
  let attempts = 0;
  await page.route("**/api/publications/*/view", (route) => {
    attempts++;
    return attempts === 1 ? route.abort() : route.continue();
  });
  await page.goto("/studio");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(attempts).toBe(0);
  await page.goto(path);
  await expect(page.locator(".paper h3")).toContainText("Olivia");
  await expect.poll(() => attempts).toBe(1);
  expect(await count()).toBe(0);
  const response = page.waitForResponse((r) => r.url().endsWith(api));
  await page.reload();
  const recorded = await response;
  expect(recorded.status()).toBe(204);
  const headers = await recorded.request().allHeaders();
  expect(headers.cookie).toBeUndefined();
  expect(headers.referer).toBeUndefined();
  expect(await count()).toBe(1);
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await request.post(api, {
    headers: { "sec-fetch-site": "cross-site", "x-wishora": "view" },
  });
  await request.post(api, { headers: { "sec-fetch-site": "same-origin" } });
  expect(await count()).toBe(1);
  expect(attempts).toBe(2);
  await request.post(fixture + "release", { data: { slug, release: null } });
  await page.reload();
  await expect(page.getByText("Invitation unavailable")).toBeVisible();
  expect(attempts).toBe(2);
});

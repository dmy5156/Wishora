import { test, expect, type Page } from "@playwright/test";
test.setTimeout(120000);
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const status = (page: Page) => page.locator(".history [role=status]");
async function login(page: Page) {
  await page.getByLabel("Email address").fill("guest@example.com");
  await page.getByLabel("Password").fill("mock-password");
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(/dashboard$/);
}
async function create(page: Page) {
  await page.goto("/login");
  await login(page);
  await button(page, "Create project").click();
  await expect(page.getByLabel("Project title")).toBeVisible({
    timeout: 20000,
  });
}
test("mock publishing: migration, address checks, exact saved revision, republish and revoke", async ({
  page,
}) => {
  await page.goto("/studio");
  const title = page.getByLabel("Project title");
  const name = "Local " + crypto.randomUUID().slice(0, 8);
  await title.fill(name);
  await button(page, "Publish").click();
  await button(page, "Continue to dashboard").click();
  await expect(page).toHaveURL(/login/);
  await login(page);
  await button(page, "Copy local draft to cloud").click();
  await expect(title).toHaveValue(name, { timeout: 20000 });
  await button(page, "Publish").click();
  const address = page.getByLabel("Custom address");
  await address.fill("bad--slug");
  await expect(button(page, "Publish invitation")).toBeDisabled();
  await address.fill("ADMIN");
  await expect(page.getByText(/taken or reserved/)).toBeVisible();
  const slug = "garden-" + crypto.randomUUID();
  await address.fill(slug.toUpperCase());
  await expect(page.getByText("Address available")).toBeVisible();
  const sent: number[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/publications") && r.method() === "POST")
      sent.push(r.postDataJSON().expectedRevision);
  });
  await button(page, "Publish invitation").evaluate((b) => {
    (b as HTMLButtonElement).click();
    (b as HTMLButtonElement).click();
  });
  await expect(
    page.getByText("Invitation published.", { exact: true }),
  ).toBeVisible();
  expect(sent).toEqual([1]);
  const link = page.getByRole("link", { name: /Open invitation/ });
  await expect(link).toHaveAttribute("href", "http://localhost:3100/i/" + slug);
  await button(page, "Close publishing").click();
  await title.fill(name + " updated");
  await button(page, "Publish").click();
  await expect(page.getByText(/Unpublished changes/)).toBeVisible();
  await expect(page.getByText(/Saved draft · revision 2/)).toBeVisible();
  await button(page, "Republish").click();
  await expect(page.getByText("Invitation republished.")).toBeVisible();
  expect(sent).toEqual([1, 2]);
  await page.getByText("Version history (2)").click();
  await expect(page.getByText("Version 2 · Live")).toBeVisible();
  await button(page, "Close publishing").click();
  await page.goto("/dashboard");
  const card = page.locator(".dash-card").filter({ hasText: name });
  await expect(card.locator(".dash-badge")).toHaveText("Published");
  await card.getByRole("button", { name: "Publish" }).click();
  page.once("dialog", (d) => d.dismiss());
  await button(page, "Unpublish").click();
  await expect(link).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await button(page, "Unpublish").click();
  await expect(page.getByText("Invitation unpublished.")).toBeVisible();
  await expect(
    page.getByText("Unpublished", { exact: true }).first(),
  ).toBeVisible();
  expect((await page.request.get("/api/publications/" + slug)).status()).toBe(
    404,
  );
  expect(
    await page.evaluate(() => localStorage.getItem("wishora.draft")),
  ).toContain(name);
});
test("mock publishing: failed saves and slug races leave the draft intact", async ({
  page,
}) => {
  await create(page);
  await page.route("**/api/projects", (r) => r.abort());
  await page.getByLabel("Project title").fill("Keep this change");
  await expect(status(page)).toHaveText("Save error");
  await button(page, "Publish").click();
  await page.getByLabel("Custom address").fill("spring-flowers");
  await expect(page.getByText("Address available")).toBeVisible();
  await expect(button(page, "Publish invitation")).toBeDisabled();
  await button(page, "Close publishing").click();
  await page.unroute("**/api/projects");
  await page
    .getByRole("button", { name: "Retry save", exact: true })
    .first()
    .click();
  await expect(status(page)).toHaveText("Saved");
  await page.route("**/api/publications", (r) => r.fulfill({ status: 409 }));
  await button(page, "Publish").click();
  await page.getByLabel("Custom address").fill("spring-flowers");
  await button(page, "Publish invitation").click();
  await expect(page.getByText(/address or project changed/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Open invitation/ })).toHaveCount(
    0,
  );
});
test("mock publishing: pending uploads block release", async ({ page }) => {
  await create(page);
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => (finish = resolve));
  await page.route("**/api/media", async (r) => {
    if (
      r.request().method() === "POST" &&
      r.request().postDataJSON().action === "begin"
    )
      await gate;
    await r.fulfill({ status: 404 });
  });
  if (await button(page, "Sections").isVisible())
    await button(page, "Sections").click();
  await page.getByLabel("Add section").selectOption("gallery");
  await page.getByLabel("Upload images").setInputFiles("public/lake.webp");
  try {
    await expect(page.getByText(/Uploading 0%/).first()).toBeVisible();
    await button(page, "Publish").click();
    await page.getByLabel("Custom address").fill("lake-photo");
    await expect(page.getByText("Photo upload in progress.")).toBeVisible();
    await expect(button(page, "Publish invitation")).toBeDisabled();
  } finally {
    finish();
  }
});

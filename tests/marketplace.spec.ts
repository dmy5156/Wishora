import { test, expect } from "@playwright/test";
import { registry } from "../features/invitation/templates/registry";
test.setTimeout(90000);
test("seeded catalog matches registry, filters, searches and previews", async ({
  page,
}) => {
  await page.goto("/templates");
  const cards = page.locator("main a");
  await expect(cards).toHaveCount(10, { timeout: 15000 });
  await expect(page.getByText("Premium", { exact: true })).toHaveCount(7);
  await page.getByRole("button", { name: "Wedding" }).click();
  await expect(page.getByRole("button", { name: "Wedding" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(cards).toHaveCount(4);
  const input = page.getByRole("searchbox");
  await input.fill("GREEN");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Evergreen");
  await input.fill("missing");
  await expect(page.getByRole("status")).toContainText("No templates match");
  await page.getByText("Clear filters").click();
  await page.getByRole("button", { name: "Birthday" }).click();
  await expect(cards).toHaveCount(2);
  await page.getByRole("button", { name: "All occasions" }).click();
  for (const { metadata, content, media } of registry.templates) {
    await page.getByRole("link", { name: "Preview " + metadata.title }).click();
    await expect(page).toHaveTitle(new RegExp(metadata.title));
    await expect(page.locator(".paper")).toContainText(content.first);
    await expect(page.locator(".paper")).toHaveCSS(
      "background-image",
      new RegExp(media.background),
    );
    expect((await page.request.get(media.background)).ok()).toBe(true);
    await page.getByText("Replay preview").click();
    await expect(page.locator(".paper.animated")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByText("All templates", { exact: true }).click();
  }
});
test("anonymous selection persists in local Studio", async ({ page }) => {
  await page.goto("/templates/evergreen");
  await page.getByText("Use template").click();
  await expect(page).toHaveURL(/\/studio$/);
  const selected = page.locator(".samples [aria-pressed=true]");
  await expect(selected).toContainText("Evergreen");
  await expect(page.locator(".history [role=status]")).toHaveText("Saved");
  await page.reload();
  await expect(selected).toContainText("Evergreen");
});
test("mock login returns to selection and creates cloud project", async ({
  page,
}) => {
  await page.goto("/templates/amalfi-coast");
  await page.getByText("Sign in to create a cloud project").click();
  await page.getByLabel("Email address").fill("guest@example.com");
  await page.getByLabel("Password").fill("mock-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/templates\/amalfi-coast$/);
  await page.getByText("Use template").click();
  await expect(page).toHaveURL(/studio\/[\da-f-]+$/, { timeout: 15000 });
  await expect(page.getByLabel("Project title")).toHaveValue("Amalfi Coast");
});
test("mock registration preserves the design through verification", async ({
  page,
}) => {
  await page.goto("/login?template=amalfi-coast");
  await page.getByText("Create account").click();
  await expect(page).toHaveURL(/register\?template=amalfi-coast$/);
  await page.getByLabel("Email address").fill("guest@example.com");
  await page.getByLabel("New password").fill("mock-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("verification link");
  await page.goto("/auth/callback?code=valid&template=amalfi-coast");
  await expect(page).toHaveURL(/templates\/amalfi-coast$/);
});

test("single-honoree fields, reduced motion and switching preserve local edits", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/templates/birthday-bloom");
  await expect(page.locator(".paper h3")).toHaveCSS("animation-name", "none");
  await page.getByText("Use template").click();
  await expect(page).toHaveURL(/\/studio$/);
  const mobile = page.viewportSize()!.width <= 960;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  async function fields() {
    if (mobile) await button("Sections").click();
    await page
      .locator("#sections")
      .getByRole("button", { name: "Honoree", exact: true })
      .click();
    await expect(page.getByLabel("Second partner")).toHaveCount(0);
  }
  await fields();
  await page.getByLabel("Birthday name").fill("Morgan");
  await expect(page.locator(".workbench h3")).toHaveText("Morgan");
  if (mobile) await button("Sections").click();
  await button("Little Miracle").click();
  await page
    .locator("#sections")
    .getByRole("button", { name: "Honoree", exact: true })
    .click();
  await page.getByLabel("Guest of honor").fill("Noor");
  await expect(page.locator(".workbench h3")).toHaveText("Noor");
  await expect(page.locator(".history [role=status]")).toHaveText("Saved");
  await page.reload();
  // Wait for local draft restoration before switching.
  await expect(page.locator(".workbench h3")).toHaveText("Noor");
  if (mobile) await button("Sections").click();
  await button("Birthday Bloom").click();
  await expect(page.locator(".workbench h3")).toHaveText("Morgan");
});

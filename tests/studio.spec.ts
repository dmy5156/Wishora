import { test, expect } from "@playwright/test";

test("landing draft opens in studio, previews full screen and returns home", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Customize Evergreen" }).click();
  await page.getByLabel("First partner").fill("Rae");
  await page.getByRole("link", { name: "Open studio" }).click();
  await expect(page).toHaveURL(/\/studio$/);
  const live = page.getByRole("region", { name: "Live invitation" });
  await expect(live).toContainText("Rae");
  await expect(live.locator("article")).toHaveCSS(
    "background-position-x",
    "50%",
  );
  await page.getByLabel("Project title").fill("Garden wedding");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Rae");
  expect(
    await dialog.evaluate(
      (el) => el.clientWidth === innerWidth && el.clientHeight === innerHeight,
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Project title")).toHaveValue("Garden wedding");
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("responsive panels, device sizes, selection and section management", async ({
  page,
}) => {
  await page.goto("/studio");
  const compact = page.viewportSize()!.width <= 960;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const sections = page.getByRole("complementary", {
    name: "Templates and sections",
  });
  const props = page.getByRole("complementary", { name: "Properties" });
  const paper = page.locator(".workbench article");
  const width = await paper.evaluate((el) => el.clientWidth);
  await button("Mobile").click();
  expect(await paper.evaluate((el) => el.clientWidth)).toBeLessThan(width);
  await button("Desktop").click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (compact) {
    await expect(sections).toBeHidden();
    await expect(props).toBeHidden();
    await button("Sections").click();
    await expect(button("Sections")).toHaveAttribute("aria-expanded", "true");
    await expect(sections).toBeFocused();
  }
  await sections.getByRole("button", { name: "Venue", exact: true }).click();
  await expect(props).toBeVisible();
  await props.getByLabel("Venue").fill("Garden House");
  const venue = paper.locator('[data-section-id="venue"]');
  await expect(venue).toHaveAttribute("aria-pressed", "true");
  await expect(venue).toHaveText("Garden House");
  await button("Move up").click();
  await expect(paper.locator("[data-section-id]").nth(3)).toHaveText(
    "Garden House",
  );
  await page.getByRole("tab", { name: "Style" }).click();
  await button("framed").click();
  await expect(venue).toHaveAttribute("data-variant", "framed");
  if (compact) await button("Sections").click();
  await button("Hide Venue").click();
  await expect(venue).toHaveCount(0);
  await button("Show Venue").click();
  for (const [name, pos] of [
    ["Evergreen", "50%"],
    ["Amalfi Coast", "100%"],
    ["Blush Garden", "0%"],
  ]) {
    await button(name).click();
    await expect(paper).toHaveCSS("background-position-x", pos);
    await expect(venue).toHaveText("Garden House");
  }
  await expect(venue).toHaveAttribute("data-variant", "framed");
  if (compact) {
    await page.keyboard.press("Escape");
    await expect(button("Sections")).toBeFocused();
  }
  await paper.locator('[data-section-id="names"]').press("Enter");
  await props.getByLabel("First partner").fill("Kai");
  await expect(paper).toContainText("Kai");
  await paper.locator('[data-section-id="message"]').click();
  await props.getByLabel("Invitation message").fill("Join us!");
  await expect(paper).toContainText("Join us!");
  if (compact) {
    await button("Properties").click();
    await expect(props).toBeHidden();
  }
});

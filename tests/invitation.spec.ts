import { test, expect } from "@playwright/test";

test("edit and replay a wedding invitation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByText("Browse templates", { exact: true }).click();
  await expect(page.locator(".design")).toHaveCount(3);
  await page.getByRole("button", { name: "Customize Blush Garden" }).click();
  const preview = page.locator(".preview");
  for (const [label, value] of [
    ["First partner", "Alex"],
    ["Second partner", "Sam"],
    ["Venue", "Rose Hall"],
    ["Invitation message", "Join our celebration!"],
    ["Wedding date", "2028-02-29"],
  ]) {
    await page.getByLabel(label).fill(value);
    await expect(preview).toContainText(
      label === "Wedding date" ? "February 29, 2028" : value,
    );
  }
  await page.getByRole("button", { name: "Preview" }).click();
  await page.getByText("Replay").click();
  await expect(page.locator(".animated")).toHaveCSS("animation-name", "reveal");
  await page.keyboard.press("Escape");
  for (const name of ["Evergreen", "Amalfi Coast"]) {
    await page.getByRole("button", { name: "Customize " + name }).click();
    await expect(preview).toContainText("Alex");
    await page.getByLabel("Close").click();
  }
  await page.reload();
  await page.getByText("View demo").click();
  await expect(preview).toContainText("Olivia");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

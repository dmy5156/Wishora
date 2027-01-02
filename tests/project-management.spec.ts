import { test, expect, type Page } from "@playwright/test";
import { registry } from "../features/invitation/templates/registry";
import { projectQuery } from "../lib/supabase/project-query";
test.setTimeout(90000);
async function open(page: Page, email = "catalogue") {
  if (email === "catalogue")
    await page.request.post("http://127.0.0.1:3142/fixtures/library", {
      data: registry.get("blush-garden"),
    });
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email + "@example.com");
  await page.getByLabel("Password").fill("mock-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/dashboard$/, { timeout: 15000 });
  await page
    .getByRole("navigation", { name: "Dashboard" })
    .getByText("Invitations")
    .click();
  await expect(
    page.getByRole("heading", { name: "All invitations" }),
  ).toBeVisible({ timeout: 10000 });
}
test("unsupported query parameters fall back to safe options", () => {
  expect(
    projectQuery.parse({
      page: -1,
      status: "published",
      occasion: "concert",
      sort: "owner_id",
      display: "custom",
    }),
  ).toEqual(projectQuery.parse({}));
});
test("mock projects: pagination, list layout, title search, status, occasion and sorting", async ({
  page,
}) => {
  await open(page);
  const titles = page.locator(".dash-title");
  await expect(titles).toHaveCount(9);
  await expect(titles.first()).toHaveText("Event 01");
  await page.getByRole("link", { name: "List", exact: true }).click();
  await expect(page.locator('[data-display="list"]')).toBeVisible();
  await page.getByRole("link", { name: /Next/ }).click();
  await expect(titles).toHaveText(["Event 10", "Event 11"]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: /Previous/ }).click();
  await expect(titles).toHaveCount(9);
  const form = page.getByRole("search");
  await form.getByLabel("Sort by").selectOption("created_at");
  await form.getByRole("button", { name: "Apply" }).click();
  await expect(titles.first()).toHaveText("Event 11");
  await form.getByLabel("Status").selectOption("archived");
  await form.getByLabel("Occasion").selectOption("wedding");
  await form.getByLabel("Sort by").selectOption("title");
  await form.getByRole("button", { name: "Apply" }).click();
  await expect(titles).toHaveText([
    "Event 02",
    "Event 04",
    "Event 06",
    "Event 08",
    "Event 10",
  ]);
  await form.getByLabel("Project title").fill("eVenT 08");
  await form.getByRole("button", { name: "Apply" }).click();
  await expect(titles).toHaveText(["Event 08"]);
  await form.getByLabel("Project title").fill(".*");
  await form.getByRole("button", { name: "Apply" }).click();
  await expect(
    page.getByText("No invitations match your filters."),
  ).toBeVisible();
  await form.getByRole("link", { name: "Clear" }).click();
  await expect(titles).toHaveCount(9);
  await page.getByRole("link", { name: "Grid", exact: true }).click();
  await expect(page.locator('[data-display="grid"]')).toBeVisible();
});
test("mock projects: create, private preview, rename, duplicate and confirmed deletion", async ({
  page,
}, info) => {
  await open(page, "guest");
  await page.getByLabel("Starting template").selectOption("evergreen");
  let creates = 0;
  page.on("request", (r) => {
    if (
      r.url().endsWith("/api/projects") &&
      r.postDataJSON().command.action === "create"
    )
      creates++;
  });
  await page
    .getByRole("button", { name: "Create project" })
    .evaluate((button) => {
      (button as HTMLButtonElement).click();
      (button as HTMLButtonElement).click();
    });
  await expect(page.getByLabel("Project title")).toHaveValue("Evergreen", {
    timeout: 15000,
  });
  expect(creates).toBe(1);
  const path = new URL(page.url()).pathname;
  await page.goto("/dashboard/projects");
  const card = page
    .locator("article")
    .filter({ has: page.locator('a.dash-title[href="' + path + '"]') });
  await expect(card.locator("time")).toContainText("Edited");
  await card.getByText("Preview").click();
  await expect(page.getByRole("dialog").locator(".paper")).toBeVisible();
  await page.keyboard.press("Escape");
  const name = "Library " + info.project.name;
  await card.getByText("Rename").click();
  await page.getByLabel("New title").fill(name);
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(card.locator(".dash-title")).toHaveText(name, {
    timeout: 10000,
  });
  await card.getByText("Duplicate").click();
  await expect(page).toHaveURL(/\/studio\/[^/]+$/, { timeout: 15000 });
  await expect(page.getByLabel("Project title", { exact: true })).toHaveValue(
    name + " (copy)",
  );
  await page.goto("/dashboard/projects");
  const copy = page
    .getByRole("link", { name: name + " (copy)", exact: true })
    .locator("..");
  page.once("dialog", (dialog) => dialog.dismiss());
  await copy.getByText("Delete").click();
  await expect(copy).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await copy.getByText("Delete").click();
  await expect(copy).toHaveCount(0);
  await card.getByRole("link", { name: "Edit " + name }).click();
  await expect(page).toHaveURL(new URL(path, page.url()).href, {
    timeout: 15000,
  });
  await expect(page.getByLabel("Project title", { exact: true })).toHaveValue(
    name,
  );
});
test("mock projects: another account cannot load, rename, copy or delete an invitation", async ({
  page,
  browser,
}) => {
  await open(page);
  const path = await page.locator(".dash-title").first().getAttribute("href");
  const id = path?.split("/").at(-1);
  const other = await browser.newPage();
  try {
    await open(other, "guest");
    await expect(other.locator('a[href="' + path + '"]')).toHaveCount(0);
    for (const action of ["preview", "rename", "duplicate", "delete"]) {
      const response = await other.request.post("/api/projects", {
        headers: { "X-Wishora": "studio" },
        data: {
          account: "11111111-1111-4111-8111-111111111111",
          command: {
            id,
            revision: 1,
            action,
            ...(action === "rename" ? { title: "Changed" } : {}),
          },
        },
      });
      expect(response.status()).toBe(409);
    }
    await page.reload();
    await expect(page.locator(".dash-title").first()).toHaveText("Event 01");
  } finally {
    await other.close();
  }
});

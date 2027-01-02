import { registry } from "../features/invitation/templates/registry";
import { expect, test, type Page } from "@playwright/test";
test.describe("Customer dashboard with isolated Supabase fixtures", () => {
  test.setTimeout(90000);
  async function login(page: Page, account: string) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(account + "@example.com");
    await page.getByLabel("Password").fill("mock-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15000 });
  }
  test("anonymous visitors cannot access any dashboard view", async ({
    page,
  }) => {
    for (const path of [
      "/dashboard",
      "/dashboard/projects",
      "/dashboard/drafts",
    ]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
      await expect(
        page.getByRole("navigation", { name: "Dashboard" }),
      ).toHaveCount(0);
    }
  });
  test("empty account, responsive navigation and keyboard account controls", async ({
    page,
  }) => {
    await login(page, "empty");
    await expect(
      page.getByRole("heading", { name: "No cloud projects yet." }),
    ).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Dashboard" });
    await expect(nav.getByText("Overview")).toHaveAttribute(
      "aria-current",
      "page",
    );
    const stats = page.getByRole("region", { name: "Account summary" });
    await expect(stats).toContainText("0 B of 20 MiB");
    await expect(stats.locator("strong")).toHaveText(["0", "0"]);
    await expect(page.locator("article")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await nav.getByText("Drafts").click();
    await expect(page.getByText("No drafts yet.")).toBeVisible();
    await nav.getByText("Invitations").click();
    await expect(
      page.getByRole("heading", { name: "All invitations" }),
    ).toBeVisible();
    const account = page.getByRole("button", { name: "Account menu" });
    await account.press("Enter");
    await expect(
      page.getByText("Signed in as empty@example.com"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(account).toBeFocused();
    await expect(account).toHaveAttribute("aria-expanded", "false");
  });
  test("failed project query recovers without reporting an empty account", async ({
    page,
  }) => {
    await login(page, "outage");
    await expect(
      page.getByText("Unable to load cloud projects.", { exact: false }),
    ).toBeVisible();
    await expect(page.getByText("No cloud projects yet.")).toHaveCount(0);
    await page.getByRole("button", { name: "Reload" }).click();
    await expect(page.getByText("No cloud projects yet.")).toBeVisible();
  });
  test("recent projects, draft filter, media usage and project links", async ({
    page,
  }) => {
    await page.request.post("http://127.0.0.1:3142/fixtures/library", {
      data: registry.get("blush-garden"),
    });
    await login(page, "library");
    const stats = page.getByRole("region", { name: "Account summary" });
    await expect(stats.locator("strong")).toHaveText(["2", "1"]);
    await expect(stats).toContainText("3 MiB of 20 MiB · 1 MiB reserved");
    await expect(stats.getByRole("progressbar")).toHaveAttribute(
      "value",
      "4194304",
    );
    await expect(page.locator("article .dash-title")).toHaveText([
      "Garden party",
      "Dinner",
    ]);
    await page.getByRole("navigation").getByText("Drafts").click();
    await expect(page.locator("article .dash-title")).toHaveText([
      "Garden party",
    ]);
    await page.getByRole("link", { name: "Edit Garden party" }).click();
    await expect(page.getByLabel("Project title")).toHaveValue("Garden party", {
      timeout: 15000,
    });
  });
});

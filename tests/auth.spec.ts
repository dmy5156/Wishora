import { test, expect, type Page } from "@playwright/test";
async function credentials(page: Page, password = "mock-password") {
  await page.getByLabel("Email address").fill("guest@example.com");
  await page.getByLabel("password").fill(password);
  await page.getByRole("button").click();
}
test.describe("Supabase Auth HTTP mock", () => {
  test.setTimeout(90000);
  test("protects private pages and rejects external callback destinations", async ({
    page,
  }) => {
    for (const path of [
      "/dashboard",
      "/reset-password",
      "/auth/callback?code=bad&next=//example.org",
    ]) {
      await page.goto(path);
      await expect(page).toHaveURL(/localhost:3100\/login(\?expired=1)?$/);
    }
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "expired",
    );
  });
  test("login and logout preserve an anonymous draft", async ({ page }) => {
    await page.goto("/studio");
    await page.getByLabel("Project title").fill("Before login");
    await expect(page.locator(".history [role=status]")).toHaveText("Saved");
    await page.goto("/login?next=https://example.org");
    await credentials(page, "wrong");
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Sign-in failed",
    );
    await credentials(page);
    await expect(page).toHaveURL("http://localhost:3100/dashboard");
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByText(/Signed in as/)).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/studio");
    await expect(page.getByLabel("Project title")).toHaveValue("Before login");
  });
  test("registration and verification exchange a PKCE code", async ({
    page,
  }) => {
    await page.goto("/register");
    await credentials(page);
    await expect(page.getByRole("status")).toContainText("verification link");
    await page.goto("/auth/callback?code=valid&template=//example.org&next=https://example.org");
    await expect(page).toHaveURL("http://localhost:3100/dashboard");
  });
  test("recovery link opens a validated password reset", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill("guest@example.com");
    await page.getByRole("button").click();
    await expect(page.getByRole("status")).toContainText("reset link");
    await page.goto("/auth/callback?flow=recovery&code=valid");
    await page.getByLabel("New password").fill("new-password");
    await page.getByRole("button").click();
    await expect(page.getByText("Password updated.")).toBeVisible();
  });
});

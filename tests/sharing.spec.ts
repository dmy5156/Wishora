import { expect, test } from "@playwright/test";
import jsQR from "jsqr";
import sharp from "sharp";
import { invitationUrl, whatsAppUrl } from "../lib/publications/sharing";

test("canonical URLs reject untrusted origins and normalize valid slugs", () => {
  expect(invitationUrl("https://events.example.org/", "Forest-Walk")).toBe(
    "https://events.example.org/i/forest-walk",
  );
  for (const origin of [
    null,
    "http://events.example.org",
    "javascript:alert(1)",
    "https://someone@example.org",
    "https://example.org/subpath",
    "https://example.org/?token=test",
  ])
    expect(invitationUrl(origin, "garden")).toBeNull();
  expect(invitationUrl("https://example.org", "../draft")).toBeNull();
});

test("WhatsApp encodes the message and one canonical URL together", () => {
  const text = "Rose & Lily 💐\nSave 20% + #friends?";
  const link = "https://events.example.org/i/rose";
  const encoded = new URL(whatsAppUrl(text, link));
  expect(encoded.origin).toBe("https://wa.me");
  expect([...encoded.searchParams]).toEqual([["text", text + "\n" + link]]);
  expect(new URL(whatsAppUrl(" ", link)).searchParams.get("text")).toBe(link);
});

test("mock publication: fallback, both QR formats, metadata, native sharing and revocation", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
    });
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("guest@example.com");
  await page.getByLabel("Password").fill("mock-password");
  await button("Sign in").click();
  await button("Create project").click();
  const title = "Private " + crypto.randomUUID().slice(0, 10);
  await page.getByLabel("Project title").fill(title);
  await button("Publish").click();
  const slug = "invitation-" + crypto.randomUUID();
  const url = "http://localhost:3100/i/" + slug;
  await page.getByLabel("Custom address").fill(slug);
  await expect(button("Copy link")).toHaveCount(0);
  await button("Publish invitation").click();
  const input = page.getByLabel("Public invitation URL");
  await expect(input).toHaveValue(url, { timeout: 15000 });
  await expect(button("Share via device")).toHaveCount(0);
  await button("Copy link").click();
  await expect(input).toBeFocused();
  expect(
    await input.evaluate((el: HTMLInputElement) =>
      el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0),
    ),
  ).toBe(url);
  const text = "Join us & celebrate! 🥳";
  await page.getByLabel("Sharing message").fill(text);
  await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
    "href",
    whatsAppUrl(text, url),
  );
  await button("Show QR code").click();
  for (const format of ["PNG", "SVG"]) {
    const pending = page.waitForEvent("download");
    await button("Download " + format).click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe(
      "invitation-qr." + format.toLowerCase(),
    );
    const image = sharp(await file.path());
    expect((await image.metadata()).format).toBe(format.toLowerCase());
    const { data, info } = await image
      .resize(512)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(
      jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data,
    ).toBe(url);
  }
  await button("Close publishing").click();
  await page.goto(url);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    url,
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    url,
  );
  expect(await page.content()).not.toContain(title);
  await page.goto("/dashboard");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "share", {
      value: async (payload: ShareData) => {
        document.body.dataset.shared = JSON.stringify(payload);
      },
    }),
  );
  const card = page.locator(".dash-card").filter({ hasText: title });
  await card.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByLabel("Sharing message").fill(text);
  expect(await page.locator("body").getAttribute("data-shared")).toBeNull();
  await button("Share via device").click();
  expect(
    JSON.parse((await page.locator("body").getAttribute("data-shared"))!),
  ).toEqual({ title: "Invitation", text, url });
  await button("Close publishing").click();
  await card.getByRole("button", { name: "Publish" }).click();
  page.once("dialog", (d) => d.accept());
  await button("Unpublish").click();
  await expect(
    page.getByText("Invitation unpublished.", { exact: true }),
  ).toBeVisible();
  await expect(input).toHaveCount(0);
  await expect(button("Show QR code")).toHaveCount(0);
  await button("Close publishing").click();
  await expect(
    card.getByRole("button", { name: "Share", exact: true }),
  ).toHaveCount(0);
});

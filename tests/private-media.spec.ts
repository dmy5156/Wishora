import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { checkMetadata, decodeUpload } from "../lib/media/image";
import { maxImageBytes } from "../features/invitation/media/storage";

test("actual image decode rejects forged, truncated and mismatched objects", async () => {
  for (const format of ["png", "webp", "jpeg"] as const) {
    const bytes = await sharp({
      create: { width: 10, height: 10, channels: 3, background: "green" },
    })
      .toFormat(format)
      .toBuffer();
    const type = "image/" + format;
    await decodeUpload(bytes, type, bytes.length);
    await expect(decodeUpload(bytes, type, bytes.length - 1)).rejects.toThrow();
    await expect(
      decodeUpload(bytes.subarray(0, 16), type, 16),
    ).rejects.toThrow();
    await expect(
      decodeUpload(
        bytes,
        format === "jpeg" ? "image/png" : "image/jpeg",
        bytes.length,
      ),
    ).rejects.toThrow();
  }
  for (const metadata of [
    { ContentLength: 4, ContentType: "image/png" },
    { ContentLength: 5, ContentType: "image/jpeg" },
    { ContentLength: 5, ContentType: "image/png", ContentEncoding: "gzip" },
  ]) {
    expect(() => checkMetadata(5, "image/png", metadata)).toThrow();
  }
  expect(() =>
    checkMetadata(maxImageBytes + 1, "image/png", {
      ContentLength: maxImageBytes + 1,
      ContentType: "image/png",
    }),
  ).toThrow();
});
async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("guest@example.com");
  await page.getByLabel("Password").fill("mock-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/dashboard$/);
}
test("mock Auth: deny missing sessions, cross-project requests and supplied keys", async ({
  page,
}) => {
  test.setTimeout(60000);
  const scope = {
    account: "11111111-1111-4111-8111-111111111111",
    project: crypto.randomUUID(),
    reference: crypto.randomUUID(),
  };
  const send = async (data: object) =>
    (
      await page.request.post("/api/media", {
        headers: { "x-wishora": "studio" },
        data,
      })
    ).status();
  const begin = {
    ...scope,
    action: "begin",
    name: "a.jpg",
    size: 123,
    type: "image/jpeg",
  };
  expect(await send(begin)).toBe(401);
  await login(page);
  expect(await send({ ...begin, account: crypto.randomUUID() })).toBe(403);
  expect(await send({ ...begin, key: "other/key" })).toBe(400);
  expect(await send({ ...begin, size: maxImageBytes + 1 })).toBe(400);
  expect(await send({ ...begin, type: "video/mp4" })).toBe(400);
  expect(await send(begin)).toBe(404);
  expect(await send({ ...scope, action: "resolve" })).toBe(404);
  expect(
    await send({ ...scope, action: "finish", asset: crypto.randomUUID() }),
  ).toBe(404);
});
test("mock storage: quota failure, retry and private resolution preserve the migration ID", async ({
  page,
}) => {
  test.setTimeout(90000);
  const bytes = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const sections = page.getByRole("button", { name: "Sections", exact: true });
  await page.goto("/studio");
  if (await sections.isVisible()) await sections.click();
  await page.getByLabel("Add section").selectOption("gallery");
  await page
    .getByLabel("Upload images")
    .setInputFiles({ name: "a.png", mimeType: "image/png", buffer: bytes });
  await expect(page.locator(".workbench .photos img")).toHaveCount(1);
  await expect(page.locator(".history [role=status]")).toHaveText("Saved");
  const local = await page.evaluate(() =>
    localStorage.getItem("wishora.draft"),
  );
  const reference = local?.match(/local:([a-f0-9-]+)/)?.[1];
  expect(reference).toBeTruthy();
  await login(page);
  let attempts = 0,
    ready = false,
    received = 0;
  const seen: string[] = [];
  await page.route("**/api/media", async (route) => {
    const body = route.request().postDataJSON();
    seen.push(body.reference);
    const url = "/fixture-photo";
    if (body.action === "resolve")
      return route.fulfill(ready ? { json: { url } } : { status: 404 });
    if (body.action === "begin")
      return route.fulfill(
        ++attempts === 1
          ? { status: 413 }
          : { json: { url, asset: crypto.randomUUID() } },
      );
    if (body.action === "finish") ready = true;
    await route.fulfill({ json: { ready } });
  });
  await page.route("**/fixture-photo", async (route) => {
    if (route.request().method() === "PUT") {
      received = route.request().postDataBuffer()?.length ?? 0;
      return route.fulfill({ status: 200 });
    }
    await route.fulfill({ body: bytes, contentType: "image/png" });
  });
  await page.getByText("Copy local draft to cloud").click();
  await expect(page.getByLabel("Project title")).toBeVisible();
  if (await sections.isVisible()) await sections.click();
  await page.getByRole("button", { name: "Upload local photos" }).click();
  await expect(page.locator(".draft-files")).toContainText(
    "Storage quota exceeded",
  );
  await page.getByRole("button", { name: "Retry upload" }).click();
  await expect(page.locator(".draft-files")).toContainText(
    "1 private photo ready",
  );
  expect(received).toBe(bytes.length);
  const remote = await page.context().newPage();
  await remote.route("**/api/media", async (route) => {
    seen.push(route.request().postDataJSON().reference);
    await route.fulfill({ json: { url: "/fixture-photo" } });
  });
  await remote.route("**/fixture-photo", (route) =>
    route.fulfill({ body: bytes, contentType: "image/png" }),
  );
  await remote.goto(page.url());
  await expect(remote.locator(".workbench .photos img")).toBeVisible();
  await expect(remote.locator(".draft-files")).toContainText(
    "1 private photo ready",
  );
  expect([...new Set(seen)]).toEqual([reference]);
});

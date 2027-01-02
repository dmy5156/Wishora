import { test, expect, type APIRequestContext } from "@playwright/test";
import { registry } from "../features/invitation/templates/registry";
import { projectSnapshot } from "../lib/publications/snapshot";

async function release(
  request: APIRequestContext,
  slug: string,
  value: unknown,
) {
  const response = await request.post(
    "http://127.0.0.1:3142/fixtures/release",
    { data: { slug, release: value } },
  );
  expect(response.ok()).toBeTruthy();
}

test("anonymous guests see each published design without editor controls", async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  for (const t of registry.templates) {
    const slug = crypto.randomUUID();
    const { config } = projectSnapshot(t);
    await release(request, slug, { config, media: [] });
    const response = await page.goto("/i/" + slug);
    expect(response?.status()).toBe(200);
    const paper = page.locator(".paper");
    await expect(paper).toHaveAttribute("data-layout", t.theme.layout);
    await expect(paper).toHaveCSS(
      "background-image",
      new RegExp(t.media.background),
    );
    for (const section of config.sections.filter(
      (s) => s.kind === "envelope",
    )) {
      await page.locator('[data-section-id="' + section.id + '"]').click();
    }
    await expect(paper).toContainText(t.content.first);
    await expect(
      page.locator("input,textarea,select,[aria-pressed]"),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("only the active snapshot reaches HTML, hydration, metadata and API", async ({
  page,
  request,
}) => {
  const slug = crypto.randomUUID();
  const path = "/i/" + slug;
  await page.addInitScript(() => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === "wishora.draft")
        document.documentElement.dataset.draft = "read";
      return get.call(this, key);
    };
  });
  const template = structuredClone(registry.get("evergreen"));
  template.content.message = "PRIVATE-DRAFT";
  template.sections = template.sections.filter((s) => s.kind !== "message");
  template.content.first = "Aster";
  const publish = () =>
    release(request, slug, {
      config: projectSnapshot(template).config,
      media: [],
    });
  await publish();
  const response = await page.goto(path);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  await expect(page).toHaveTitle(/Aster/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    /Aster/,
  );
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
    "content",
    /noindex/,
  );
  expect(await response?.text()).not.toMatch(
    /PRIVATE-DRAFT|object_key|owner_id|local:/,
  );
  expect(
    await (await request.get("/api/publications/" + slug)).text(),
  ).not.toContain("PRIVATE-DRAFT");
  await expect(page.locator("html")).not.toHaveAttribute("data-draft", "read");
  template.content.first = "Cedar";
  await publish();
  const updated = await page.reload();
  await expect(page).toHaveTitle(/Cedar/);
  expect(await updated?.text()).not.toContain("Aster");
  await release(request, slug, null);
  for (const url of [path, "/i/bad--slug", "/i/" + crypto.randomUUID()]) {
    const missing = await page.goto(url);
    await expect(
      page.getByRole("heading", { name: "Invitation unavailable" }),
    ).toBeVisible();
    expect(await missing?.text()).not.toContain("Cedar");
  }
});

test("reduced motion envelope opens to countdown, timeline and retryable approved photo", async ({
  page,
  request,
}) => {
  const slug = crypto.randomUUID();
  const t = structuredClone(registry.get("evergreen"));
  const ref = crypto.randomUUID();
  const defaults = { visible: true, variant: "classic" as const, delayMs: 0 };
  t.sections = [
    { ...defaults, id: "gate", kind: "envelope" },
    { ...defaults, id: "time", kind: "countdown" },
    {
      ...defaults,
      id: "story",
      kind: "timeline",
      overrides: {
        story: [{ label: "First meeting", description: "By the lake" }],
      },
    },
    {
      ...defaults,
      id: "album",
      kind: "gallery",
      overrides: { photos: [{ src: "local:" + ref, alt: "Lake" }] },
    },
  ];
  const { config, handles } = projectSnapshot(t);
  const handle = handles.get(ref);
  await release(request, slug, {
    config,
    media: [{ handle, mimeType: "image/webp", sizeBytes: 123 }],
  });
  let attempts = 0;
  await page.route(
    "**/api/publications/" + slug + "/media/" + handle,
    (route) =>
      ++attempts === 1
        ? route.fulfill({ status: 404 })
        : route.fulfill({
            path: "public/lake.webp",
            contentType: "image/webp",
          }),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/i/" + slug);
  await expect(page.locator(".paper")).toHaveCSS("animation-name", "none");
  expect(attempts).toBe(0);
  await page.getByRole("button", { name: "Open invitation" }).click();
  await expect(page.getByRole("timer")).toHaveText(/\d+d/);
  await expect(page.getByText("First meeting")).toBeVisible();
  await page.getByRole("button", { name: "Retry image" }).click();
  await expect
    .poll(() =>
      page
        .getByRole("img", { name: "Lake" })
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
});

import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { initialEditor, editorReducer } from "../components/editor/state";
import {
  decodeDraft,
  encodeDraft,
  parseImport,
  draftKey,
} from "../components/editor/persistence";
import {
  maxImageBytes,
  validateImage,
} from "../features/invitation/media/storage";

test("draft versions, cached layouts and imported configurations are validated", () => {
  const state = editorReducer(initialEditor(), {
    type: "template",
    id: "evergreen",
  });
  const raw = encodeDraft(state.present);
  expect(decodeDraft(raw)).toEqual(state.present);
  expect(() =>
    decodeDraft(raw.replace('"schemaVersion":1', '"schemaVersion":99')),
  ).toThrow();
  expect(() =>
    decodeDraft(raw.replace('"active":"names"', '"active":"unknown"')),
  ).toThrow();
  for (const raw of [
    "{",
    "{}",
    JSON.stringify({
      ...state.present.template,
      metadata: { id: "missing", title: "Test" },
    }),
    JSON.stringify({
      ...state.present.template,
      content: {
        ...state.present.template.content,
        photos: [{ src: "blob:local", alt: "X" }],
      },
    }),
  ])
    expect(() => parseImport(raw)).toThrow();
});

test("validation rejects oversize, empty, forged and unsupported images", async () => {
  for (const [type, bytes] of [
    ["image/png", 0],
    ["image/png", maxImageBytes + 1],
    ["image/svg+xml", 5],
    ["image/jpeg", 8],
    ["image/webp", 16],
    ["image/png", 10],
  ] as const) {
    await expect(
      validateImage(new Blob([new Uint8Array(bytes)], { type })),
    ).rejects.toThrow();
  }
});

async function sections(page: Page) {
  const toggle = page.getByRole("button", { name: "Sections", exact: true });
  if (
    (await toggle.isVisible()) &&
    (await toggle.getAttribute("aria-expanded")) === "false"
  )
    await toggle.click();
}
async function gallery(page: Page) {
  await page.goto("/studio");
  await sections(page);
  await page.getByLabel("Add section").selectOption("gallery");
}
async function fixture(page: Page, type: string) {
  const base64 = await page.evaluate((type) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 8;
    return canvas.toDataURL(type).split(",")[1];
  }, type);
  return {
    name: "sample." + type.split("/")[1],
    mimeType: type,
    buffer: Buffer.from(base64, "base64"),
  };
}
const json = (buffer: Buffer) => ({
  name: "invitation.json",
  mimeType: "application/json",
  buffer,
});
test("local photos survive reordering, replacement, reload and removal; JSON works without blobs", async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  await gallery(page);
  await page.getByLabel("Project title").fill("Lake wedding");
  const live = page.locator(".workbench .photos img");
  const upload = page.getByLabel("Upload images");
  await upload.setInputFiles({
    name: "fake.png",
    mimeType: "image/png",
    buffer: Buffer.from("fake"),
  });
  await expect(page.locator("#properties [role=alert]")).toContainText(
    "do not match",
  );
  await upload.setInputFiles([
    await fixture(page, "image/png"),
    await fixture(page, "image/jpeg"),
  ]);
  await expect(live).toHaveCount(2);
  await expect(live.first()).toHaveAttribute("src", /^blob:/);
  await page.getByLabel("Alternative text").first().fill("Lake view");
  await page.getByRole("button", { name: "Later" }).first().click();
  await expect(live.last()).toHaveAttribute("alt", "Lake view");
  const previous = await live.first().getAttribute("src");
  await page
    .getByLabel("Replace image")
    .first()
    .setInputFiles(await fixture(page, "image/webp"));
  await expect(live.first()).not.toHaveAttribute("src", previous!);
  await expect(live.first()).toHaveAttribute("src", /^blob:/);
  await expect
    .poll(() =>
      page.evaluate(async (url) => {
        try {
          await fetch(url!);
          return false;
        } catch {
          return true;
        }
      }, previous),
    )
    .toBe(true);
  await expect(page.locator(".history [role=status]")).toHaveText("Saved");
  const stored = await page.evaluate(
    (key) => localStorage.getItem(key),
    draftKey,
  );
  expect(stored).toContain("local:");
  expect(stored).not.toContain("blob:");
  await page.reload();
  await expect(page.getByLabel("Project title")).toHaveValue("Lake wedding");
  await expect(live).toHaveCount(2);
  await expect(live.last()).toHaveAttribute("alt", "Lake view");
  await expect
    .poll(() =>
      live.evaluateAll((nodes) =>
        nodes.every((n) => n instanceof HTMLImageElement && n.naturalWidth > 0),
      ),
    )
    .toBe(true);
  await sections(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const exported = await readFile(await (await download).path());
  expect(exported.toString()).not.toMatch(/blob:|base64,/);
  expect(
    parseImport(exported.toString()).sections.at(-1)?.overrides?.photos,
  ).toHaveLength(2);
  await page
    .getByLabel("Import JSON")
    .setInputFiles(json(Buffer.from('{"schemaVersion":99}')));
  await expect(page.locator(".draft-files [role=alert]")).toBeVisible();
  await expect(live).toHaveCount(2);
  if (page.viewportSize()!.width <= 960)
    await page.getByRole("button", { name: "Properties", exact: true }).click();
  await page.getByRole("button", { name: "Remove photo" }).first().click();
  await expect(live).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(live).toHaveCount(2);
  const fresh = await browser.newPage();
  try {
    await fresh.goto(page.url());
    await fresh.getByLabel("Import JSON").setInputFiles(json(exported));
    await expect(
      fresh.locator(".workbench").getByText("Image unavailable"),
    ).toHaveCount(2);
  } finally {
    await fresh.close();
  }
});

test("invalid saved drafts are preserved until explicit recovery", async ({
  page,
}) => {
  await page.goto("/studio");
  await page.evaluate((key) => localStorage.setItem(key, "corrupt"), draftKey);
  await page.reload();
  await expect(page.locator(".history")).toContainText("Recovery error");
  await page.getByLabel("Project title").fill("Recovered");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), draftKey),
  ).toBe("corrupt");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Replace draft" }).click();
  await expect(page.locator(".history")).toContainText("Saved");
  await page.reload();
  await expect(page.getByLabel("Project title")).toHaveValue("Recovered");
});

test("failed autosave can retry without losing the draft", async ({ page }) => {
  await page.goto("/studio");
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "wishora.draft") {
        Storage.prototype.setItem = write;
        throw new DOMException("Full", "QuotaExceededError");
      }
      write.call(this, key, value);
    };
  });
  await page.getByLabel("Project title").fill("Local edits");
  await expect(page.locator(".history")).toContainText("Save error");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".history")).toContainText("Saved");
  await page.reload();
  await expect(page.getByLabel("Project title")).toHaveValue("Local edits");
});

test("imported design settings survive switching and draft recovery", () => {
  const initial = initialEditor();
  const base = initial.present.template;
  const template = {
    ...base,
    metadata: { ...base.metadata, title: "My flowers" },
    media: { ...base.media, positionX: 45 },
    animation: { ...base.animation, durationMs: 1400 },
  };
  const imported = editorReducer(initial, { type: "import", template });
  const switched = editorReducer(imported, {
    type: "template",
    id: "evergreen",
  });
  const restored = editorReducer(initial, {
    type: "restore",
    document: decodeDraft(encodeDraft(switched.present)),
  });
  expect(
    editorReducer(restored, { type: "template", id: base.metadata.id }).present
      .template,
  ).toEqual(template);
});

test("stale autosave leaves newer local data intact", async ({ page }) => {
  await page.goto("/studio");
  await expect(page.locator(".history")).toContainText("Saved");
  const other = encodeDraft({
    ...initialEditor().present,
    title: "Newer draft",
  });
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [draftKey, other],
  );
  await page.getByLabel("Project title").fill("Older tab");
  await expect(page.locator(".history")).toContainText("Recovery error");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), draftKey),
  ).toBe(other);
  await page.reload();
  await expect(page.getByLabel("Project title")).toHaveValue("Newer draft");
});

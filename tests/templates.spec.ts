import { test, expect } from "@playwright/test";
import {
  createRegistry,
  registry,
} from "../features/invitation/templates/registry";
import { templateSchema } from "../features/invitation/schemas/template";

const base = registry.get("blush-garden");

test("registered designs survive JSON round trips and registry reordering", () => {
  const ids = [
    "blush-garden",
    "evergreen",
    "amalfi-coast",
    "royal-heritage",
    "golden-vows",
    "birthday-bloom",
    "midnight-celebration",
    "forever-us",
    "love-letter",
    "little-miracle",
  ];
  const reversed = createRegistry([...registry.templates].reverse());
  expect(registry.templates.map((t) => t.metadata.id)).toEqual(ids);
  for (const id of ids) {
    const template = registry.get(id);
    expect(templateSchema.parse(JSON.parse(JSON.stringify(template)))).toEqual(
      template,
    );
    expect(reversed.get(id)).toEqual(template);
  }
  const sections = [...base.sections].reverse();
  expect(templateSchema.parse({ ...base, sections }).sections).toEqual(
    sections,
  );
});

test("registry rejects duplicate IDs and unknown lookups", () => {
  expect(() => createRegistry([base, base])).toThrow("Duplicate template ID");
  expect(() => registry.get("unknown")).toThrow("Unknown template ID");
});

test("invalid configurations fail at registration", () => {
  const invalid = {
    version: { schemaVersion: 2 },
    occasion: { occasion: "unknown" },
    id: { metadata: { ...base.metadata, id: "bad id" } },
    date: { content: { ...base.content, date: "2027-02-29" } },
    color: { theme: { ...base.theme, colors: { ink: "red" } } },
    font: {
      theme: {
        ...base.theme,
        typography: { body: "unknown", heading: "sans" },
      },
    },
    media: {
      media: { ...base.media, background: "https://example.com/a.png" },
    },
    timing: { animation: { ...base.animation, durationMs: -1 } },
    missing: { sections: [] },
    duplicate: { sections: [base.sections[1], ...base.sections.slice(1)] },
    unknown: {
      sections: [{ kind: "script", delayMs: 0 }, ...base.sections.slice(1)],
    },
    executable: { render: () => null },
  };
  for (const [reason, change] of Object.entries(invalid)) {
    expect(() => createRegistry([{ ...base, ...change }]), reason).toThrow();
  }
});

test("each design displays its artwork, live edits and configured animation", async ({
  page,
}) => {
  await page.goto("/");
  for (const template of registry.templates.slice(0, 3)) {
    const { metadata, media, animation, sections } = template;
    await page
      .getByRole("button", { name: "Customize " + metadata.title })
      .click();
    const paper = page.locator(".preview .paper");
    await expect(paper).toHaveCSS(
      "background-position-x",
      media.positionX + "%",
    );
    await expect(paper).toHaveCSS("background-image", /stationery\.webp/);
    await page.getByLabel("Venue").fill(metadata.title + " Hall");
    await expect(paper).toContainText(metadata.title + " Hall");
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(paper).toHaveCSS("animation-name", animation.effect);
    await expect(paper).toHaveCSS(
      "animation-duration",
      animation.durationMs / 1000 + "s",
    );
    const delays = await paper
      .locator("div > *")
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).animationDelay),
      );
    expect(delays).toEqual(
      sections
        .filter((s) => s.visible)
        .map((section) => section.delayMs / 1000 + "s"),
    );
    await page.keyboard.press("Escape");
  }
});

test("occasion-specific names and media are validated for the expanded registry", () => {
  for (const template of registry.templates) {
    const solo = ["birthday", "baby-shower"].includes(template.occasion);
    const second = solo ? "Unexpected" : undefined;
    expect(
      templateSchema.safeParse({
        ...template,
        content: { ...template.content, second },
      }).success,
    ).toBe(false);
    if (solo)
      expect(
        templateSchema.safeParse({
          ...template,
          sections: [
            { ...template.sections[0], overrides: { second: "Hidden" } },
          ],
        }).success,
      ).toBe(false);
    expect(
      templateSchema.safeParse({
        ...template,
        media: { ...template.media, background: "/untrusted.svg" },
      }).success,
    ).toBe(false);
  }
});

import { test, expect } from "@playwright/test";
import { renderToStaticMarkup } from "react-dom/server";
import { Invitation } from "../features/invitation/engine/renderer";
import { registry } from "../features/invitation/templates/registry";
import { templateSchema } from "../features/invitation/schemas/template";
import { remaining } from "../features/invitation/sections/Countdown";

const base = registry.get("evergreen");
const content = {
  ...base.content,
  photos: [{ src: "/lake.webp", alt: "Lake Como" }],
  story: [{ label: "2024", description: "Our first date" }],
  closing: "See you soon",
};
const sections = [
  "hero",
  "timeline",
  "event",
  "countdown",
  "gallery",
  "message",
  "closing",
].map((kind) => ({ id: kind, kind }));
const full = templateSchema.parse({ ...base, content, sections });

test("section IDs are unique even across kinds and configuration is inert", () => {
  for (const change of [
    { sections: [...sections, { id: "hero", kind: "event" }] },
    { sections: [{ id: "a", kind: "message", visible: "no" }] },
    { sections: [{ id: "a", kind: "message", variant: "<style>" }] },
    { content: { ...content, closing: "<script>alert(1)</script>" } },
    {
      content: {
        ...content,
        photos: [{ src: "javascript:alert(1)", alt: "x" }],
      },
    },
    { sections: [{ id: "a", kind: "hero", onClick: "run()" }] },
  ])
    expect(templateSchema.safeParse({ ...full, ...change }).success).toBe(
      false,
    );
});
test("optional sections disappear when empty, text is escaped, and countdown stops at zero", () => {
  const html = renderToStaticMarkup(
    <Invitation
      template={full}
      data={{ ...base.content, date: "", message: "<b>Hello</b>" }}
    />,
  );
  expect(html).toContain("&lt;b&gt;Hello&lt;/b&gt;");
  expect(html).not.toMatch(
    /data-section-id="(timeline|gallery|closing|countdown)"/,
  );
  expect(remaining(90061000, 0)).toBe("1d 1h 1m 1s");
  expect(remaining(0, 100)).toBe("0d 0h 0m 0s");
});
test("an envelope gates subsequent sections", () => {
  const template = templateSchema.parse({
    ...full,
    sections: [{ kind: "envelope", id: "open" }, ...sections],
  });
  const html = renderToStaticMarkup(<Invitation template={template} />);
  expect(html).toContain("Open invitation");
  expect(html).not.toContain(content.first);
});
test("renderer preserves order, variants and repeated types while hiding sections", async ({
  page,
}) => {
  const template = templateSchema.parse({
    ...full,
    sections: [
      { id: "intro", kind: "closing", variant: "framed" },
      { id: "hidden", kind: "message", visible: false },
      ...sections,
    ],
  });
  const html = renderToStaticMarkup(<Invitation template={template} />);
  await page.route("**/fixture", (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  await page.goto("/fixture");
  const ids = await page
    .locator("[data-section-id]")
    .evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute("data-section-id")),
    );
  expect(ids).toEqual(["intro", ...sections.map((s) => s.id)]);
  await expect(page.locator('[data-variant="framed"]')).toHaveText(
    content.closing,
  );
  await expect(page.getByRole("img", { name: "Lake Como" })).toBeVisible();
  await expect(page.getByText("Our first date")).toBeVisible();
  await expect(page.getByRole("timer")).toBeAttached();
});
test("reduced motion, edits and visible sections survive template switching", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const template of registry.templates.slice(0,3)) {
    await page
      .getByRole("button", { name: "Customize " + template.metadata.title })
      .click();
    const paper = page.locator(".preview .paper");
    if (template === registry.templates[0])
      await page.getByLabel("First partner").fill("Rowan");
    await expect(paper).toContainText("Rowan");
    expect(
      await paper
        .locator("[data-section-id]")
        .evaluateAll((nodes) =>
          nodes.map((n) => n.getAttribute("data-section-id")),
        ),
    ).toEqual(template.sections.filter((s) => s.visible).map((s) => s.id));
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(paper).toHaveCSS("animation-name", "none");
    await expect(paper.locator("h3")).toHaveCSS("animation-name", "none");
    await page.keyboard.press("Escape");
  }
});

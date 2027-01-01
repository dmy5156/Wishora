import { test, expect } from "@playwright/test";
import { templateSchema } from "../features/invitation/schemas/template";
import { registry } from "../features/invitation/templates/registry";
const base = registry.get("blush-garden");

test("inspector rejects unsafe or out-of-range configuration", () => {
  const validMotion = { enabled: true, preset: "zoom", durationMs: 650 };
  const parse = (change: object) =>
    templateSchema.safeParse({
      ...base,
      sections: [{ ...base.sections[0], ...change }],
    });
  expect(
    parse({
      motion: validMotion,
      style: { background: "#224466", size: 24, font: "sans", spacing: 6 },
    }).success,
  ).toBe(true);
  for (const style of [
    { font: "system-ui" },
    { background: "url(https://example.com)" },
    { ink: "red;" },
    { size: 9 },
    { size: 73 },
    { align: "justify" },
    { spacing: 65 },
    { position: "fixed" },
  ])
    expect(parse({ style }).success).toBe(false);
  for (const motion of [
    { durationMs: 0 },
    { durationMs: 10001 },
    { enabled: 1 },
    { preset: "eval()" },
  ])
    expect(parse({ motion: { ...validMotion, ...motion } }).success).toBe(
      false,
    );
  for (const overrides of [
    { columns: 0 },
    { columns: 5 },
    { address: "<script>" },
    { story: [{ label: "<b>", description: "Test" }] },
    { photos: [{ src: "javascript:alert(1)", alt: "x" }] },
    { time: "17:00" },
    { date: "2027-03-28", time: "02:30", timeZone: "Europe/Rome" },
  ])
    expect(parse({ overrides }).success).toBe(false);
});

test("style and motion tabs update only the selected section and honor reduced motion", async ({
  page,
}) => {
  await page.goto("/studio");
  const props = page.locator("#properties");
  if (page.viewportSize()!.width <= 960)
    await page.getByRole("button", { name: "Properties" }).click();
  const names = page.locator('.workbench [data-section-id="names"]');
  await props.getByRole("tab", { name: "Style" }).click();
  await expect(props.getByLabel("First partner")).toHaveCount(0);
  await props.getByLabel("Text color", { exact: true }).fill("#112233");
  await props.getByLabel("Background color").fill("#fffedd");
  await props.getByLabel("Accent color").fill("#aabbcc");
  await props.getByLabel("Font family").selectOption("sans");
  await props.getByLabel("Font size").fill("32");
  await props.getByLabel("Text alignment").selectOption("right");
  await props.getByLabel("Section spacing").fill("12");
  await expect(names).toHaveCSS("font-size", "32px");
  await expect(names).toHaveCSS("text-align", "right");
  await expect(names).toHaveCSS("margin-top", "12px");
  await expect(names).toHaveCSS("font-family", /DM Sans/);
  await expect(names).toHaveCSS("color", "rgb(17, 34, 51)");
  await expect(names).toHaveCSS("background-color", "rgb(255, 254, 221)");
  await expect(names.locator("i")).toHaveCSS("color", "rgb(170, 187, 204)");
  await expect(page.locator(".workbench article")).not.toHaveCSS(
    "color",
    "rgb(17, 34, 51)",
  );
  await props.getByRole("tab", { name: "Animation" }).click();
  await props.getByLabel("Animation preset").selectOption("zoom");
  await props.getByLabel("Duration").fill("1200");
  await props.getByRole("slider").press("ArrowRight");
  await expect(names).toHaveCSS("animation-name", "zoom");
  await expect(names).toHaveCSS("animation-duration", "1.2s");
  await expect(names).toHaveCSS("animation-delay", "0.8s");
  await props.getByLabel("Enable animation").uncheck();
  await expect(names).toHaveCSS("animation-name", "none");
  await props.getByLabel("Enable animation").check();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(names).toHaveCSS("animation-name", "none");
});

test("content controls update event, countdown, gallery, timeline and closing", async ({
  page,
}) => {
  await page.goto("/studio");
  const props = page.locator("#properties");
  const live = page.locator(".workbench");
  async function add(kind: string) {
    if (page.viewportSize()!.width <= 960)
      await page.getByRole("button", { name: "Sections", exact: true }).click();
    await page.getByLabel("Add section").selectOption(kind);
  }
  await add("event");
  await props.getByLabel("Wedding date").fill("2031-06-02");
  await props.getByLabel("Event time").fill("18:30");
  await props.getByLabel("Timezone").selectOption("Europe/Rome");
  await props.getByLabel("Address").fill("12 Lake Road");
  await expect(live).toContainText("18:30 Europe/Rome");
  await expect(live).toContainText("12 Lake Road");
  await add("countdown");
  await props.getByLabel("Wedding date").fill("2099-06-01");
  await props.getByLabel("Show seconds").uncheck();
  await expect(live.getByLabel("Wedding countdown")).toHaveText(/d .*h .*m$/);
  await add("gallery");
  await expect(props.getByLabel("Address")).toHaveCount(0);
  await props.getByText("+ Add photo").click();
  await props
    .getByRole("combobox", { name: "Image", exact: true })
    .selectOption("/stationery.webp");
  await props.getByLabel("Alternative text").fill("Our venue");
  await props.getByLabel("Columns").selectOption("1");
  const image = live.getByAltText("Our venue");
  await image.scrollIntoViewIfNeeded();
  await expect(image).toHaveJSProperty(
    "src",
    new URL("/stationery.webp", page.url()).href,
  );
  await expect
    .poll(() =>
      image.evaluate(
        (node) => node instanceof HTMLImageElement && node.naturalWidth > 0,
      ),
    )
    .toBe(true);
  await props.getByText("Remove photo").click();
  await expect(live.locator(".photos")).toHaveCount(0);
  await add("timeline");
  await props.getByText("+ Add moment").click();
  await props.getByLabel("Milestone").fill("First date");
  await props.getByLabel("Description").pressSequentially("Lake Como");
  await expect(live.locator(".story")).toContainText("Lake Como");
  await props.getByText("Remove moment").click();
  await expect(live.locator(".story")).toHaveCount(0);
  await add("closing");
  await props.getByLabel("Closing message").fill("See you there!");
  await expect(live).toContainText("See you there!");
});

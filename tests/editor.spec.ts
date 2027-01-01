import { expect, test } from "@playwright/test";
import {
  initialEditor,
  editorReducer as apply,
  historyLimit,
  isDirty,
} from "../components/editor/state";
import { templateSchema } from "../features/invitation/schemas/template";

test("selection is transient and validated content, title and theme undo independently", () => {
  const start = initialEditor();
  const selected = apply(start, { type: "select", id: "message" });
  expect(selected.present.active).toBe("message");
  expect(isDirty(selected)).toBe(false);
  expect(selected.past).toHaveLength(0);
  const edited = apply(selected, {
    type: "edit",
    field: "message",
    value: "Hello",
  });
  expect(edited.present.template.content.message).toBe("Hello");
  expect(selected.present.template.content.message).not.toBe("Hello");
  const theme = {
    ...edited.present.template.theme,
    colors: { ink: "#224466" },
  };
  const styled = apply(edited, { type: "theme", theme });
  const titled = apply(styled, { type: "title", value: "Wedding" });
  expect(titled.present.title).toBe("Wedding");
  expect(isDirty(titled)).toBe(true);
  let state = titled;
  for (const expected of [styled, edited, selected]) {
    state = apply(state, { type: "undo" });
    expect(state.present).toEqual(expected.present);
  }
  expect(isDirty(state)).toBe(false);
  for (const expected of [edited, styled, titled]) {
    state = apply(state, { type: "redo" });
    expect(state.present).toEqual(expected.present);
  }
  expect(
    templateSchema.parse(JSON.parse(JSON.stringify(state.present.template))),
  ).toEqual(state.present.template);
});

test("sections keep their identity, independent content, order and selection across history", () => {
  const original = initialEditor();
  const added = apply(original, {
    type: "add",
    kind: "message",
    newId: "welcome",
  });
  const copy = apply(added, {
    type: "duplicate",
    id: "welcome",
    newId: "copy",
  });
  expect(copy.present.active).toBe("copy");
  const edited = apply(copy, {
    type: "edit",
    id: "copy",
    field: "message",
    value: "New",
  });
  expect(edited.present.template.sections.at(-2)?.overrides?.message).not.toBe(
    "New",
  );
  const moved = apply(edited, { type: "move", id: "copy", offset: -1 });
  expect(moved.present.template.sections.at(-2)?.id).toBe("copy");
  const hidden = apply(moved, { type: "toggle", id: "copy" });
  expect(hidden.present.template.sections.at(-2)?.visible).toBe(false);
  const styled = apply(hidden, {
    type: "patch",
    id: "copy",
    change: { delayMs: 300, variant: "script" },
  });
  expect(styled.present.template.sections.at(-2)).toMatchObject({
    delayMs: 300,
    variant: "script",
  });
  const removed = apply(styled, { type: "remove", id: "copy" });
  expect(removed.present.active).toBe("welcome");
  let state = removed;
  for (const expected of [
    styled,
    hidden,
    moved,
    edited,
    copy,
    added,
    original,
  ]) {
    state = apply(state, { type: "undo" });
    expect(state.present).toEqual(expected.present);
  }
  for (const expected of [
    added,
    copy,
    edited,
    moved,
    hidden,
    styled,
    removed,
  ]) {
    state = apply(state, { type: "redo" });
    expect(state.present).toEqual(expected.present);
  }
});
test("invalid updates, collisions and boundaries cannot corrupt history", () => {
  const start = initialEditor();
  for (const action of [
    { type: "edit", field: "first", value: "<button>" },
    { type: "edit", field: "date", value: "2027-02-29" },
    { type: "patch", id: "venue", change: { delayMs: -1 } },
    { type: "add", kind: "message", newId: "names" },
    { type: "duplicate", id: "venue", newId: "bad id" },
    {
      type: "theme",
      theme: { ...start.present.template.theme, colors: { ink: "red" } },
    },
  ] as const) {
    const result = apply(start, action);
    expect(result.error).toBeTruthy();
    expect(result.present).toBe(start.present);
    expect(result.past).toHaveLength(0);
  }
  expect(apply(start, { type: "move", id: "heading", offset: -1 })).toBe(start);
  let state = start;
  for (const section of start.present.template.sections)
    state = apply(state, { type: "remove", id: section.id });
  expect(state.present.template.sections).toHaveLength(1);
  expect(state.error).toBeTruthy();
});
test("bounded history discards redo after a new change", () => {
  let state = initialEditor();
  for (let i = 0; i < historyLimit + 5; i++)
    state = apply(state, { type: "title", value: String(i) });
  expect(state.past).toHaveLength(historyLimit);
  state = apply(state, { type: "undo" });
  expect(state.future).toHaveLength(1);
  state = apply(state, { type: "toggle", id: "message" });
  expect(state.future).toHaveLength(0);
  expect(apply(state, { type: "redo" }).present).toEqual(state.present);
});
test("switching retains layouts and reset is reversible", () => {
  const changed = apply(initialEditor(), { type: "toggle", id: "date" });
  const other = apply(changed, { type: "template", id: "evergreen" });
  expect(other.present.template.metadata.id).toBe("evergreen");
  const back = apply(other, { type: "template", id: "blush-garden" });
  expect(back.present.template.sections).toEqual(
    changed.present.template.sections,
  );
  const reset = apply(other, { type: "reset" });
  expect(reset.present).toEqual(initialEditor("evergreen").present);
  expect(isDirty(reset)).toBe(false);
  expect(apply(reset, { type: "undo" }).present).toEqual(other.present);
});

test("Studio undo and redo restore visibility, order, independent duplicates and confirmed reset", async ({
  page,
}) => {
  await page.goto("/studio");
  const compact = page.viewportSize()!.width <= 960;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const paper = page.locator(".workbench article");
  const ids = () =>
    paper
      .locator("[data-section-id]")
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute("data-section-id")),
      );
  const original = await ids();
  await expect(button("Undo")).toBeDisabled();
  if (compact) await button("Sections").click();
  await button("Hide Venue").click();
  expect(await ids()).not.toContain("venue");
  await button("Undo").click();
  expect(await ids()).toEqual(original);
  await button("Redo").click();
  expect(await ids()).not.toContain("venue");
  await button("Undo").click();
  await page
    .locator("#sections")
    .getByRole("button", { name: "Venue", exact: true })
    .click();
  await button("Move up").click();
  expect((await ids())[3]).toBe("venue");
  await button("Undo").click();
  expect(await ids()).toEqual(original);
  await button("Redo").click();
  expect((await ids())[3]).toBe("venue");
  await button("Duplicate").click();
  await page.getByLabel("Venue", { exact: true }).fill("Second Hall");
  await expect(paper).toContainText("Second Hall");
  await expect(paper).toContainText("Villa Balbianello");
  await button("Remove").click();
  await expect(paper).not.toContainText("Second Hall");
  await button("Undo").click();
  await expect(paper).toContainText("Second Hall");
  page.once("dialog", (d) => d.dismiss());
  await button("Reset").click();
  await expect(paper).toContainText("Second Hall");
  page.once("dialog", (d) => d.accept());
  await button("Reset").click();
  expect(await ids()).toEqual(original);
  await expect(button("Reset")).toBeDisabled();
  await button("Undo").click();
  await expect(paper).toContainText("Second Hall");
  if (compact) await button("Sections").click();
  await page.getByLabel("Add section").selectOption("closing");
  await expect(paper).toContainText("With love");
});

test("browser restores color and text and rejects invalid input", async ({
  page,
}) => {
  await page.goto("/studio");
  if (page.viewportSize()!.width <= 960)
    await page.getByRole("button", { name: "Properties", exact: true }).click();
  const paper = page.locator(".workbench article");
  const first = page.getByLabel("First partner");
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  const original = await paper.evaluate((el) => getComputedStyle(el).color);
  await first.fill("<script>");
  await expect(page.locator("#properties").getByRole("alert")).toBeVisible();
  await expect(paper).toContainText("Olivia");
  await expect(undo).toBeDisabled();
  await first.fill("Jordan");
  await page.getByRole("tab", { name: "Style" }).click();
  await page.getByLabel("Default text color").fill("#112233");
  await expect(paper).toHaveCSS("color", "rgb(17, 34, 51)");
  await undo.click();
  await expect(paper).toHaveCSS("color", original);
  await undo.click();
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(first).toHaveValue("Olivia");
  await redo.click();
  await expect(first).toHaveValue("Jordan");
  await redo.click();
  await expect(paper).toHaveCSS("color", "rgb(17, 34, 51)");
});

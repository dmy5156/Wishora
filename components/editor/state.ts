import { controls } from "./controls";
import {
  templateSchema,
  sectionData,
  type InvitationContent,
  type Template,
  type Section,
} from "../../features/invitation/schemas/template";
import { registry } from "../../features/invitation/templates/registry";

export const historyLimit = 50;
function defaultTitle(template: Template) {
  return template.occasion === "wedding"
    ? "Our wedding invitation"
    : template.metadata.title;
}
export type Field =
  | "first"
  | "second"
  | "heading"
  | "date"
  | "venue"
  | "message"
  | "closing"
  | "address"
  | "envelopeLabel";
export type SectionPatch = Partial<
  Pick<Section, "visible" | "delayMs" | "variant" | "style" | "motion">
>;
type ExtraContent = Pick<
  InvitationContent,
  "time" | "timeZone" | "photos" | "story" | "columns" | "showSeconds"
>;
type Layout = Pick<Template, "theme" | "sections"> &
  Partial<Pick<Template, "animation" | "media" | "content">> & {
    templateTitle?: string;
  };
export type DocumentState = {
  template: Template;
  title: string;
  active: string;
  layouts: Record<string, Layout>;
};
export type EditorState = {
  present: DocumentState;
  past: DocumentState[];
  future: DocumentState[];
  error?: string;
  pending?: { field: Field; value: string };
};
type Action =
  | { type: "restore"; document: DocumentState }
  | { type: "import"; template: Template }
  | { type: "undo" | "redo" | "reset" }
  | { type: "title"; value: string }
  | { type: "select" | "template" | "remove" | "toggle"; id: string }
  | { type: "move"; id: string; offset: 1 | -1 }
  | {
      type: "patch";
      id: string;
      change: SectionPatch;
    }
  | { type: "content"; id: string; change: Partial<ExtraContent> }
  | { type: "theme"; theme: Template["theme"] }
  | { type: "edit"; field: Field; value: string; id?: string }
  | { type: "add"; kind: Section["kind"]; newId: string }
  | { type: "duplicate"; id: string; newId: string };

function defaults(id: string): DocumentState {
  const template = registry.get(id);
  return {
    template,
    title: defaultTitle(template),
    active: "names",
    layouts: {},
  };
}
export function initialEditor(id = "blush-garden"): EditorState {
  return { present: defaults(id), past: [], future: [] };
}
function equal(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}
export function isDirty({ present }: EditorState) {
  const { title, template, layouts } = present;
  return (
    title !== defaultTitle(template) ||
    !equal(template, registry.get(template.metadata.id)) ||
    Object.entries(layouts).some(([id, layout]) => {
      const base = registry.get(id);
      return (
        !equal(layout.content ?? base.content, base.content) ||
        !equal(layout.theme, base.theme) ||
        !equal(layout.sections, base.sections) ||
        !equal(layout.media ?? base.media, base.media) ||
        !equal(layout.animation ?? base.animation, base.animation) ||
        (layout.templateTitle ?? base.metadata.title) !== base.metadata.title
      );
    })
  );
}

export function editorReducer(state: EditorState, action: Action): EditorState {
  const { past, present, future } = state;
  const { template, active } = present;
  const { sections, content } = template;
  const index =
    "id" in action ? sections.findIndex((s) => s.id === action.id) : -1;
  const section = sections[index];
  const fail = (error: string) => ({ ...state, error });
  const clean = { past, present, future };
  let next = { ...present };
  let list = sections.slice();
  switch (action.type) {
    case "restore":
      return { present: action.document, past: [], future: [] };
    case "import": {
      const imported = action.template;
      if (
        !registry.templates.some(
          (t) => t.metadata.id === imported.metadata.id,
        ) ||
        !imported.sections.length
      )
        return fail("Unknown invitation template.");
      next = {
        ...present,
        template: imported,
        active: imported.sections[0].id,
        layouts: {},
      };
      list = imported.sections;
      break;
    }
    case "undo":
      return past.length
        ? {
            past: past.slice(0, -1),
            present: past[past.length - 1],
            future: [present, ...future],
          }
        : clean;
    case "redo":
      return future.length
        ? {
            past: [...past, present],
            present: future[0],
            future: future.slice(1),
          }
        : clean;
    case "select":
      return section
        ? { ...clean, present: { ...present, active: section.id } }
        : state;
    case "title":
      if (action.value.length > 80)
        return fail("Project titles can have up to 80 characters.");
      next.title = action.value;
      break;
    case "reset":
      next = defaults(template.metadata.id);
      list = next.template.sections;
      break;
    case "template": {
      const base = registry.templates.find((t) => t.metadata.id === action.id);
      if (!base) return fail("Unknown template.");
      if (action.id === template.metadata.id) return state;
      const layouts = {
        ...present.layouts,
        [template.metadata.id]: {
          sections,
          content,
          theme: template.theme,
          media: template.media,
          animation: template.animation,
          templateTitle: template.metadata.title,
        },
      };
      const {
        templateTitle,
        content: cached,
        ...layout
      } = layouts[action.id] ?? {};
      const original = registry.get(template.metadata.id);
      if (next.title === defaultTitle(original))
        next.title = defaultTitle(base);
      // Carry edits between compatible designs without copying sample text.
      const changes =
        template.occasion === base.occasion
          ? Object.fromEntries(
              Object.entries(content).filter(
                ([key, value]) =>
                  !equal(
                    value,
                    original.content[key as keyof InvitationContent],
                  ),
              ),
            )
          : {};
      next.template = {
        ...base,
        ...layout,
        metadata: {
          ...base.metadata,
          title: templateTitle ?? base.metadata.title,
        },
        content: { ...(cached ?? base.content), ...changes },
      };
      list = next.template.sections;
      delete layouts[action.id];
      next.layouts = layouts;
      break;
    }
    case "theme":
      next.template = { ...template, theme: action.theme };
      break;
    case "content": {
      if (!section) return state;
      const allowed =
        section.kind === "gallery"
          ? ["photos", "columns"]
          : section.kind === "timeline"
            ? ["story"]
            : section.kind === "countdown"
              ? ["time", "timeZone", "showSeconds"]
              : ["date", "event"].includes(section.kind)
                ? ["time", "timeZone"]
                : [];
      if (Object.keys(action.change).some((key) => !allowed.includes(key)))
        return fail("Unsupported property for this section.");
      const merge = <T extends Partial<InvitationContent>>(base: T) => {
        const result = { ...base, ...action.change };
        if (
          "time" in action.change &&
          action.change.time === undefined &&
          action.change.timeZone === undefined
        ) {
          delete result.time;
          delete result.timeZone;
        }
        return result;
      };
      list[index] = { ...section, visible: true };
      if (section.overrides)
        list[index] = { ...list[index], overrides: merge(section.overrides) };
      else next.template = { ...template, content: merge(content) };
      break;
    }
    case "edit": {
      if (action.id && !section) return state;
      if (section && !controls[section.kind]?.fields.includes(action.field))
        return fail("This field does not belong to the section.");
      const change = { [action.field]: action.value };
      const clear = action.field === "address" && action.value === "";
      const edited = { ...content, ...change };
      if (clear) delete edited.address;
      if (section) list[index] = { ...section, visible: true };
      if (section?.overrides) {
        const overrides = { ...section.overrides, ...change };
        if (clear) overrides.address = "";
        list[index] = { ...list[index], overrides };
      } else next.template = { ...template, content: edited };
      break;
    }
    case "toggle":
    case "patch": {
      if (!section) return state;
      const change =
        action.type !== "patch" ? { visible: !section.visible } : action.change;
      list[index] = {
        ...section,
        ...change,
        id: section.id,
        kind: section.kind,
      };
      break;
    }
    case "move": {
      if (!section || !sections[index + action.offset]) return state;
      list.splice(index, 1);
      list.splice(index + action.offset, 0, section);
      break;
    }
    case "remove": {
      if (!section) return state;
      if (list.length === 1) return fail("Keep at least one section.");
      list.splice(index, 1);
      if (active === section.id)
        next.active = list[Math.min(index, list.length - 1)].id;
      break;
    }
    case "add":
    case "duplicate": {
      if (list.length >= 50)
        return fail("An invitation can have up to 50 sections.");
      if (action.type === "duplicate" && !section) return state;
      const item: Section =
        action.type === "duplicate"
          ? { ...section, id: action.newId }
          : {
              id: action.newId,
              kind: action.kind,
              visible: true,
              variant: "classic",
              delayMs: 0,
            };
      // Only snapshot fields rendered by this section. Other values stay shared.
      const fields = controls[item.kind]?.fields ?? [];
      const source = sectionData(content, item);
      if (item.kind === "gallery")
        item.overrides = {
          photos: source.photos ?? [],
          columns: source.columns ?? 2,
        };
      if (item.kind === "timeline")
        item.overrides = { story: source.story ?? [] };
      if (fields.length) {
        const overrides: NonNullable<Section["overrides"]> = {};
        for (const field of fields) {
          const value = item.overrides?.[field] ?? content[field];
          if (value !== undefined) overrides[field] = value;
        }
        if (item.kind === "closing") overrides.closing ??= "With love";
        if (overrides.date && source.time) {
          overrides.time = source.time;
          overrides.timeZone = source.timeZone;
        }
        if (item.kind === "countdown")
          overrides.showSeconds = source.showSeconds ?? true;
        item.overrides = overrides;
      }
      list.splice(
        action.type === "duplicate" ? index + 1 : list.length,
        0,
        item,
      );
      next.active = item.id;
      break;
    }
  }
  if (!list.some((s) => s.id === next.active)) next.active = list[0].id;
  const result = templateSchema.safeParse({ ...next.template, sections: list });
  if (!result.success) {
    const error =
      action.type === "edit"
        ? "Enter valid, non-empty text or a valid date. Angle brackets are not allowed."
        : result.error.issues[0].message;
    return {
      ...clean,
      error,
      pending:
        action.type === "edit"
          ? { field: action.field, value: action.value }
          : undefined,
    };
  }
  next.template = result.data;
  // Keep trailing spaces in the input while typing, outside validated snapshots.
  const pending =
    action.type === "edit" && action.value !== action.value.trim()
      ? { field: action.field, value: action.value }
      : undefined;
  if (equal(next, present)) return { ...clean, pending };
  return {
    past: [...past, present].slice(-historyLimit),
    present: next,
    future: [],
    pending,
  };
}

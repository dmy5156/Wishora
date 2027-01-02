import { z } from "zod";
import { configurationSchema } from "../../components/editor/persistence";
import { templateSchema } from "../../features/invitation/schemas/template";
import { registry } from "../../features/invitation/templates/registry";

export const prompts = {
  royal:
    "Create a portrait invitation background for a royal Indian wedding. Fine gold jaali, lotus borders, Mughal arches, garnet handmade paper. Keep the central 65% quiet and dark for an overlay. No writing, people or logos.",
  birthday:
    "Create a portrait birthday stationery background. Watercolour peonies, lemon blossoms and coral ribbon in the corners. Leave the central 65% ivory and empty for text. No letters, numbers, people or logos.",
  couple:
    "Create one original watercolor portrait of the two consenting adults shown in the two reference photographs, together in a garden. Preserve each likeness and skin tone, with soft ink lines on textured cream paper. No text.",
  replace:
    "Edit this image. Replace only the background with a softly focused marigold courtyard at sunset. Preserve subjects, faces, clothing, pose and foreground edges. No text.",
  decoration:
    "A single isolated decorative gold lotus sprig with delicate filigree and fine cutouts on transparent pixels. No shadow, text, matte or checkerboard.",
  content:
    "Write concise fictional wedding invitation content for Asha and Dev at Lotus Hall, Jaipur on 2028-11-18. Return only the JSON content object, no formatting or code.",
  config:
    "Design a complete version 1 Royal Heritage wedding invitation configuration for Asha and Dev at Lotus Hall, Jaipur on 2028-11-18. Write original warm copy and order the sections. Use unique lowercase kebab-case section IDs, 6-digit hex inks with leading #, include visible names or hero, message and event. Return only the JSON object. No markup, URLs, code or tools.",
};
export type Task = keyof typeof prompts;
const royal = registry.get("royal-heritage");
const shape = templateSchema.shape;
// Restrict decoding to the fields needed for this trial. Re-validate against the
// full editor contract after decoding, including refinements absent in JSON Schema.
export const content = z.strictObject({
  heading: shape.content.shape.heading,
  first: shape.content.shape.first,
  second: shape.content.shape.second.unwrap(),
  message: shape.content.shape.message,
  date: shape.content.shape.date,
  venue: shape.content.shape.venue,
  closing: shape.content.shape.closing.unwrap(),
});
export const config = z.strictObject({
  schemaVersion: shape.schemaVersion,
  metadata: z.strictObject({
    id: z.literal(royal.metadata.id),
    title: shape.metadata.shape.title,
  }),
  occasion: z.literal("wedding"),
  content,
  theme: shape.theme,
  media: shape.media.extend({ background: z.literal(royal.media.background) }),
  sections: z
    .array(
      shape.sections.element.pick({ id: true, delayMs: true }).extend({
        kind: z.enum([
          "names",
          "hero",
          "message",
          "heading",
          "event",
          "countdown",
          "closing",
        ]),
        visible: z.boolean(),
        variant: shape.sections.element.shape.variant.unwrap(),
      }),
    )
    .min(3)
    .max(10),
  animation: shape.animation,
});
export function validate(task: "content" | "config", input: unknown) {
  const value = configurationSchema.parse(
    task === "content"
      ? { ...royal, content: content.parse(input) }
      : config.parse(input),
  );
  const kinds = value.sections.filter((s) => s.visible).map((s) => s.kind);
  if (
    task === "config" &&
    (!kinds.includes("event") ||
      !kinds.includes("message") ||
      !kinds.some((k) => k === "names" || k === "hero"))
  )
    throw new Error("missing-required-sections");
  return value;
}
export function schema(task: "content" | "config") {
  const json = z.toJSONSchema(task === "config" ? config : content, {
    override({ jsonSchema: s }) {
      if (s.const !== undefined) {
        s.enum = [s.const];
        delete s.const;
      }
      for (const key of [
        "pattern",
        "minLength",
        "maxLength",
        "exclusiveMinimum",
        "exclusiveMaximum",
      ])
        delete s[key];
    },
  });
  delete json.$schema;
  return json;
}

type Usage = {
  total_input_tokens?: number;
  total_output_tokens?: number;
  total_thought_tokens?: number;
  output_tokens_by_modality?: { modality?: string; tokens?: number }[];
};
export function estimateUsd(model: string, usage?: Usage) {
  const input = usage?.total_input_tokens,
    output = usage?.total_output_tokens;
  if (input === undefined || output === undefined) return null;
  const thoughts = usage?.total_thought_tokens ?? 0;
  // Standard list prices only. Never silently apply these to another model.
  if (model === "gemini-3.5-flash-lite")
    return (input * 0.3 + (output + thoughts) * 2.5) / 1e6;
  if (model !== "gemini-nano-banana-3") return null;
  const image = usage?.output_tokens_by_modality?.find(
    (m) => m.modality === "image",
  )?.tokens;
  if (image === undefined || image > output) return null;
  return (input * 1.5 + (output - image + thoughts) * 7.5 + image * 30) / 1e6;
}

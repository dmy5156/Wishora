import { z } from "zod";
import { templateSchema } from "../../features/invitation/schemas/template";
import { registry } from "../../features/invitation/templates/registry";
import type { DocumentState } from "./state";

export const draftKey = "wishora.draft";
const knownId = z
  .string()
  .refine((id) => registry.templates.some((t) => t.metadata.id === id));
export const configurationSchema = templateSchema.refine(
  (t) => knownId.safeParse(t.metadata.id).success,
  "Unknown template",
);
const layout = z.strictObject({
  sections: templateSchema.shape.sections,
  theme: templateSchema.shape.theme,
  media: templateSchema.shape.media.optional(),
  animation: templateSchema.shape.animation.optional(),
  templateTitle: templateSchema.shape.metadata.shape.title.optional(),
});
const draftSchema = z.strictObject({
  schemaVersion: z.literal(1),
  document: z
    .strictObject({
      template: configurationSchema,
      title: z.string().max(80),
      active: z.string(),
      layouts: z.record(knownId, layout),
    })
    .refine(
      (doc) =>
        doc.template.sections.some((s) => s.id === doc.active) &&
        Object.entries(doc.layouts).every(
          ([id, { sections, theme }]) =>
            configurationSchema.safeParse({
              ...registry.get(id),
              sections,
              theme,
            }).success,
        ),
    ),
});
export function encodeDraft(document: DocumentState) {
  return JSON.stringify({ schemaVersion: 1, document });
}
export function decodeDraft(raw: string) {
  return draftSchema.parse(JSON.parse(raw)).document;
}
export function parseImport(raw: string) {
  return configurationSchema.parse(JSON.parse(raw));
}

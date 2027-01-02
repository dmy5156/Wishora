import { z } from "zod";
import { configurationSchema } from "../../components/editor/persistence";
import type { Template } from "../../features/invitation/schemas/template";

export const cloudProject = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(80),
  revision: z.int().positive(),
  config: configurationSchema,
});
export type CloudProject = z.infer<typeof cloudProject>;
const target = { id: z.uuid(), revision: z.int().positive() };
const fields = {
  title: cloudProject.shape.title.trim().min(1),
  config: configurationSchema,
};
export const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), templateId: z.string() }),
  z.strictObject({ action: z.literal("copy"), ...fields }),
  z.strictObject({ action: z.literal("update"), ...target, ...fields }),
  z.strictObject({
    action: z.literal("rename"),
    ...target,
    title: fields.title,
  }),
  z.strictObject({ action: z.literal("preview"), ...target }),
  z.strictObject({ action: z.literal("duplicate"), ...target }),
  z.strictObject({ action: z.literal("delete"), ...target }),
]);
export type Command = z.infer<typeof command>;

// A duplicate may reuse bundled art, but cannot own the source's IndexedDB files.
export function duplicateConfig(source: Template) {
  const config = structuredClone(source);
  for (const content of [
    config.content,
    ...config.sections.map((s) => s.overrides),
  ]) {
    if (content?.photos)
      content.photos = content.photos.filter(
        (p) => !p.src.startsWith("local:"),
      );
  }
  return config;
}

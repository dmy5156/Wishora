import { z } from "zod";
import {
  templateSchema,
  sectionData,
  type Section,
  type InvitationContent,
  type Template,
} from "../../features/invitation/schemas/template";
import { registry } from "../../features/invitation/templates/registry";

export const slugSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/)
  .toLowerCase();
export const operation = z.strictObject({
  action: z.enum(["publish", "unpublish"]),
  slug: slugSchema,
  expectedRevision: z.int().positive(),
  expectedGeneration: z.int().nonnegative(),
});
export const change = operation.extend({
  projectId: z.uuid(),
  requestId: z.uuid(),
  account: z.uuid(),
});
const fields: Record<Section["kind"], readonly (keyof InvitationContent)[]> = {
  heading: ["heading"],
  names: ["first", "second"],
  hero: ["heading", "first", "second"],
  envelope: ["envelopeLabel"],
  date: ["date", "time", "timeZone"],
  venue: ["venue", "address"],
  event: ["date", "time", "timeZone", "venue", "address"],
  countdown: ["date", "time", "timeZone", "showSeconds"],
  gallery: ["photos", "columns"],
  timeline: ["story"],
  message: ["message"],
  closing: ["closing"],
};
const art = new Set([
  ...registry.templates.map((t) => t.media.background),
  "/lake.webp",
]);
const bundled = z.string().refine((src) => art.has(src));
const shape = templateSchema.shape;
const section = shape.sections.element;
const photo = shape.content.shape.photos.unwrap().element;
const guestSection = section
  .extend({
    visible: z.literal(true),
    overrides: section.shape.overrides.unwrap().extend({
      photos: z
        .array(
          photo.extend({
            src: z.union([bundled, z.templateLiteral(["media:", z.uuid()])]),
          }),
        )
        .max(24)
        .optional(),
    }),
  })
  .refine((s) =>
    Object.keys(s.overrides).every((key) =>
      fields[s.kind].some((f) => f === key),
    ),
  );
const snapshot = z.strictObject({
  schemaVersion: shape.schemaVersion,
  metadata: shape.metadata,
  occasion: shape.occasion,
  theme: shape.theme,
  media: shape.media.extend({ background: bundled }),
  animation: shape.animation,
  sections: z.array(guestSection).min(1).max(50),
});
export const guestResponse = z
  .strictObject({
    config: snapshot,
    media: z.array(
      z.strictObject({
        handle: z.uuid(),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        sizeBytes: z.int().min(1).max(5242880),
      }),
    ),
  })
  .refine(({ config, media }) => {
    const handles = new Set(
      config.sections
        .flatMap((s) => s.overrides.photos ?? [])
        .filter((p) => p.src.startsWith("media:"))
        .map((p) => p.src.slice(6)),
    );
    return (
      handles.size === media.length &&
      new Set(media.map((m) => m.handle)).size === media.length &&
      media.every((m) => handles.has(m.handle))
    );
  });

// Only server-generated handles survive. No base draft, hidden data or editor IDs.
export function projectSnapshot(template: Template) {
  const references = new Set<string>();
  for (const data of [
    template.content,
    ...template.sections.map((s) => s.overrides),
  ]) {
    for (const { src } of data?.photos ?? []) {
      if (src.startsWith("local:")) references.add(src.slice(6));
      else bundled.parse(src);
    }
  }
  const handles = new Map<string, string>();
  const sections = template.sections
    .filter((s) => s.visible)
    .map((s, index) => {
      const data = sectionData(template.content, s);
      const overrides: Partial<InvitationContent> = {};
      for (const field of fields[s.kind]) {
        const value = data[field];
        if (value !== undefined) Object.assign(overrides, { [field]: value });
      }
      if (overrides.photos)
        overrides.photos = overrides.photos.map((photo) => {
          if (!photo.src.startsWith("local:")) return photo;
          const ref = photo.src.slice(6);
          const handle = handles.get(ref) ?? crypto.randomUUID();
          handles.set(ref, handle);
          return { ...photo, src: "media:" + handle };
        });
      return { ...s, id: "section-" + (index + 1), overrides };
    });
  const { schemaVersion, occasion, theme, media, animation } = template;
  const metadata = registry.get(template.metadata.id).metadata;
  return {
    references,
    handles,
    config: snapshot.parse({
      schemaVersion,
      occasion,
      theme,
      media,
      animation,
      metadata,
      sections,
    }),
  };
}

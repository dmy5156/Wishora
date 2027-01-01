import { eventTarget } from "../engine/eventTime";
import { z } from "zod";

const text = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .regex(/^[^<>]*$/)
    .max(limit);
const sectionKind = z.enum([
  "heading",
  "names",
  "message",
  "date",
  "venue",
  "envelope",
  "hero",
  "event",
  "countdown",
  "gallery",
  "timeline",
  "closing",
]);
const identifier = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const image = z.string().regex(/^\/[a-zA-Z0-9_-]+\.(webp|png|jpg)$/);
const font = z.enum(["serif", "sans"]);
const percent = z.number().min(0).max(100);

export const templateSchema = z.strictObject({
  schemaVersion: z.literal(1),
  metadata: z.strictObject({
    id: identifier,
    title: text(80),
  }),
  occasion: z.literal("wedding"),
  content: z
    .strictObject({
      heading: text(80),
      first: text(32),
      second: text(32),
      message: text(200),
      date: z.iso.date(),
      time: z.iso.time({ precision: -1 }).optional(),
      timeZone: z.string().max(100).optional(),
      venue: text(90),
      closing: text(300).optional(),
      photos: z
        .array(z.strictObject({ src: image, alt: text(150) }))
        .max(24)
        .optional(),
      story: z
        .array(z.strictObject({ label: text(80), description: text(400) }))
        .max(30)
        .optional(),
    })
    .refine(
      (schedule) => eventTarget(schedule) !== null,
      "Provide a date alone or a unique local time with a valid IANA time zone.",
    ),
  theme: z.strictObject({
    colors: z.strictObject({ ink: z.string().regex(/^#[0-9a-f]{6}$/i) }),
    typography: z.strictObject({ body: font, heading: font }),
    layout: z.enum(["center", "top"]),
    venueWidth: percent.positive(),
  }),
  media: z.strictObject({
    background: image,
    positionX: percent,
    widthPercent: z.number().min(100).max(1000),
  }),
  sections: z
    .array(
      z.strictObject({
        id: identifier,
        kind: sectionKind,
        visible: z.boolean().default(true),
        variant: z.enum(["classic", "script", "framed"]).default("classic"),
        delayMs: z.int().min(0).max(10000).default(0),
      }),
    )
    .min(1)
    .max(50)
    .refine(
      (sections) => new Set(sections.map((s) => s.id)).size === sections.length,
      "Section IDs must be unique",
    ),
  animation: z.strictObject({
    effect: z.enum(["reveal", "none"]),
    durationMs: z.int().positive().max(10000),
  }),
});

export type Template = z.infer<typeof templateSchema>;
export type InvitationContent = Template["content"];
export type Section = Template["sections"][number];

import { occasions, singleName, type Occasion } from "./occasions";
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
export const fonts = {
  book: { name: "Book serif", css: "Georgia, 'Times New Roman', serif" },
  mono: { name: "Typewriter", css: "'Courier New', monospace" },
  serif: { name: "Cormorant Garamond", css: "var(--serif)" },
  sans: { name: "DM Sans", css: '"DM Sans Variable", sans-serif' },
};
const font = z.enum(Object.keys(fonts) as (keyof typeof fonts)[]);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const presets = ["rise", "fade", "zoom"] as const;
export const variants = ["classic", "script", "framed"] as const;
export const sizeLimits = { min: 10, max: 72 };
export const sectionStyle = z.strictObject({
  background: color.optional(),
  ink: color.optional(),
  accent: color.optional(),
  font: font.optional(),
  size: z.int().min(sizeLimits.min).max(sizeLimits.max).optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  spacing: z.int().min(0).max(64).optional(),
});
const motion = z.strictObject({
  enabled: z.boolean(),
  preset: z.enum(presets),
  durationMs: z.int().min(100).max(10000),
});
const percent = z.number().min(0).max(100);

const itemText = (limit: number) =>
  z
    .string()
    .max(limit)
    .regex(/^[^<>]*$/)
    .refine((value) => value.trim().length > 0, "Enter a non-empty value.");
const editableFields = {
  heading: text(80),
  first: text(32),
  second: text(32).optional(),
  message: text(200),
  date: z.iso.date(),
  venue: text(90),
  closing: text(300).optional(),
  address: text(180).or(z.literal("")).optional(),
  envelopeLabel: text(64).optional(),
  showSeconds: z.boolean().optional(),
  columns: z.int().min(1).max(4).optional(),
  time: z.iso.time({ precision: -1 }).optional(),
  timeZone: z.string().max(100).optional(),
  photos: z
    .array(
      z.strictObject({
        src: z.union([
          image,
          z
            .string()
            .regex(/^local:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/),
        ]),
        alt: itemText(150),
      }),
    )
    .max(24)
    .optional(),
  story: z
    .array(z.strictObject({ label: itemText(80), description: itemText(400) }))
    .max(30)
    .optional(),
};
export const templateSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    metadata: z.strictObject({
      id: identifier,
      title: text(80),
    }),
    occasion: z.enum(Object.keys(occasions) as Occasion[]),
    content: z
      .strictObject({
        ...editableFields,
      })
      .refine(
        (schedule) => eventTarget(schedule) !== null,
        "Provide a date alone or a unique local time with a valid IANA time zone.",
      ),
    theme: z.strictObject({
      colors: z.strictObject({ ink: color }),
      typography: z.strictObject({ body: font, heading: font }),
      layout: z.enum([
        "center",
        "top",
        "arch",
        "petal",
        "poster",
        "oval",
        "letter",
        "sky",
      ]),
      venueWidth: percent.positive(),
    }),
    media: z.strictObject({
      background: z.union([
        image,
        z.enum([
          "/royal-heritage.svg",
          "/golden-vows.svg",
          "/birthday-bloom.svg",
          "/midnight-celebration.svg",
          "/forever-us.svg",
          "/love-letter.svg",
          "/little-miracle.svg",
        ]),
      ]),
      positionX: percent,
      widthPercent: z.number().min(100).max(1000),
    }),
    sections: z
      .array(
        z.strictObject({
          id: identifier,
          kind: sectionKind,
          style: sectionStyle.optional(),
          motion: motion.optional(),
          overrides: z.strictObject(editableFields).partial().optional(),
          visible: z.boolean().default(true),
          variant: z.enum(variants).default("classic"),
          delayMs: z.int().min(0).max(10000).default(0),
        }),
      )
      .min(1)
      .max(50)
      .refine(
        (sections) =>
          new Set(sections.map((s) => s.id)).size === sections.length,
        "Section IDs must be unique",
      ),
    animation: z.strictObject({
      effect: z.enum(["reveal", "none"]),
      durationMs: z.int().positive().max(10000),
    }),
  })
  .refine(
    ({ occasion, content, sections }) =>
      singleName(occasion)
        ? content.second === undefined &&
          sections.every((s) => s.overrides?.second === undefined)
        : !!content.second,
    "Use one honoree for birthdays and baby showers, and two names for partner invitations.",
  )
  .refine(
    ({ sections }) =>
      sections.every(
        ({ overrides }) =>
          !overrides ||
          (overrides.date
            ? eventTarget({ ...overrides, date: overrides.date }) !== null
            : overrides.time === undefined && overrides.timeZone === undefined),
      ),
    "Invalid section event time.",
  );

export type Template = z.infer<typeof templateSchema>;
export type InvitationContent = Template["content"];
export type Section = Template["sections"][number];

export function sectionData(
  data: InvitationContent,
  section: Section,
): InvitationContent {
  const overrides = section.overrides;
  if (!overrides) return data;
  // An independent date can be date-only even when the main event has a time.
  if (overrides.date)
    return { ...data, time: undefined, timeZone: undefined, ...overrides };
  return { ...data, ...overrides };
}

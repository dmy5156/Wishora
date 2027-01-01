import type { Section } from "../../features/invitation/schemas/template";
import type { SymbolName } from "./Icon";
import type { Field } from "./state";
export const controls: Partial<
  Record<Section["kind"], { name: string; icon: SymbolName; fields: Field[] }>
> = {
  hero: { name: "Hero", icon: "names", fields: ["heading", "first", "second"] },
  event: {
    name: "Event details",
    icon: "date",
    fields: ["date", "venue", "address"],
  },
  envelope: { name: "Envelope", icon: "closing", fields: ["envelopeLabel"] },
  gallery: { name: "Photo gallery", icon: "layers", fields: [] },
  timeline: { name: "Love story", icon: "names", fields: [] },
  countdown: { name: "Countdown", icon: "date", fields: ["date"] },
  heading: { name: "Heading", icon: "heading", fields: ["heading"] },
  names: { name: "Couple names", icon: "names", fields: ["first", "second"] },
  message: { name: "Invitation message", icon: "message", fields: ["message"] },
  venue: { name: "Venue", icon: "venue", fields: ["venue", "address"] },
  date: { name: "Wedding date", icon: "date", fields: ["date"] },
  closing: { name: "Closing message", icon: "closing", fields: ["closing"] },
};

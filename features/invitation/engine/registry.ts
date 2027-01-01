import type { ComponentType } from "react";
import type { SectionProps } from "../types";
import type { Section } from "../schemas/template";
import { Countdown } from "../sections/Countdown";
import {
  Envelope,
  Hero,
  Heading,
  Names,
  Message,
  EventDetails,
  EventDate,
  Venue,
  Gallery,
  Timeline,
  Closing,
} from "../sections";

export const sectionRegistry = {
  envelope: Envelope,
  hero: Hero,
  message: Message,
  event: EventDetails,
  countdown: Countdown,
  gallery: Gallery,
  timeline: Timeline,
  closing: Closing,
  // Preserve independent positioning and delays for the original stationery.
  heading: Heading,
  names: Names,
  date: EventDate,
  venue: Venue,
} satisfies Record<Section["kind"], ComponentType<SectionProps>>;

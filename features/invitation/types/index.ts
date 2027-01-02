import type { Occasion } from "../schemas/occasions";
import type { CSSProperties } from "react";
import type { InvitationContent, Section } from "../schemas/template";

export type SectionProps = {
  occasion?: Occasion;
  data: InvitationContent;
  attrs: React.HTMLAttributes<HTMLElement> & {
    "data-section-id": string;
    "data-motion-preview"?: string;
    "data-variant": Section["variant"];
    style: CSSProperties;
  };
  onOpen: () => void;
};

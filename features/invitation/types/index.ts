import type { CSSProperties } from "react";
import type { InvitationContent, Section } from "../schemas/template";

export type SectionProps = {
  data: InvitationContent;
  attrs: {
    "data-section-id": string;
    "data-variant": Section["variant"];
    style: CSSProperties;
  };
  onOpen: () => void;
};

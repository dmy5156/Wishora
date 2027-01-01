"use client";
import { useState } from "react";
import { sectionRegistry } from "./registry";
import type { CSSProperties } from "react";
import type { Template, Section, InvitationContent } from "../schemas/template";

const fonts = { serif: "var(--serif)", sans: '"DM Sans Variable", sans-serif' };

function Sections({
  sections,
  data,
}: {
  sections: Section[];
  data: InvitationContent;
}) {
  const [opened, setOpened] = useState<string[]>([]);
  const visible = sections.filter((s) => s.visible && !opened.includes(s.id));
  const gate = visible.findIndex((s) => s.kind === "envelope");
  const shown = gate < 0 ? visible : visible.slice(0, gate + 1);
  return shown.map((section) => {
    const Component = sectionRegistry[section.kind];
    return (
      <Component
        key={section.id}
        data={data}
        attrs={{
          "data-section-id": section.id,
          "data-variant": section.variant,
          style: { animationDelay: section.delayMs + "ms" },
        }}
        onOpen={() => setOpened((ids) => [...ids, section.id])}
      />
    );
  });
}
export function Invitation({
  template,
  data = template.content,
  animate = false,
}: {
  template: Template;
  data?: InvitationContent;
  animate?: boolean;
}) {
  const { theme, media, animation, sections } = template;
  const style = {
    color: theme.colors.ink,
    fontFamily: fonts[theme.typography.body],
    backgroundImage: 'url("' + media.background + '")',
    backgroundPosition: media.positionX + "% center",
    backgroundSize: media.widthPercent + "% 100%",
    "--heading-font": fonts[theme.typography.heading],
    "--venue-width": theme.venueWidth + "cqw",
    "--duration": animation.durationMs + "ms",
  } satisfies CSSProperties & Record<`--${string}`, string>;
  return (
    <article
      className={
        animate && animation.effect === "reveal" ? "paper animated" : "paper"
      }
      data-layout={theme.layout}
      style={style}
    >
      <div>
        <Sections
          key={template.metadata.id}
          sections={sections}
          data={data}
        />{" "}
      </div>
    </article>
  );
}

"use client";
import { useState } from "react";
import { sectionRegistry } from "./registry";
import type { CSSProperties } from "react";
import type { Template, Section, InvitationContent } from "../schemas/template";

import { fonts, sectionData } from "../schemas/template";

function sectionStyles({ style, motion, delayMs, kind }: Section) {
  const css: CSSProperties & Record<string, string | number | undefined> = {
    animationDelay: delayMs + "ms",
    backgroundColor: style?.background,
    color: style?.ink,
    textAlign: style?.align,
    fontFamily: style?.font ? fonts[style.font].css : undefined,
    fontSize: style?.size ? style.size + "px" : undefined,
    marginBlock: style?.spacing,
    "--accent-ink": style?.accent,
    "--section-duration": motion ? motion.durationMs + "ms" : undefined,
    "--section-effect": motion?.enabled === false ? "none" : motion?.preset,
  };
  if (kind === "heading" && (style?.align || style?.spacing !== undefined))
    css.display = "block";
  if (kind === "hero") {
    css["--hero-size"] = css.fontSize;
    css["--hero-font"] = css.fontFamily;
  }
  if (kind === "envelope" && style?.align) {
    css.justifyItems = style.align;
    if (style.align === "left") css.marginInlineStart = 0;
    if (style.align === "right") css.marginInlineEnd = 0;
  }
  return css;
}

type Selection = { selected: string; select: (id: string) => void };
function Sections({
  occasion,
  selection,
  sections,
  data,
}: {
  selection?: Selection;
  occasion: Template["occasion"];
  sections: Section[];
  data: InvitationContent;
}) {
  const [opened, setOpened] = useState<string[]>([]);
  const visible = sections.filter((s) => s.visible && !opened.includes(s.id));
  const gate = visible.findIndex((s) => s.kind === "envelope");
  const shown = selection || gate < 0 ? visible : visible.slice(0, gate + 1);
  return shown.map((section) => {
    const Component = sectionRegistry[section.kind];
    return (
      <Component
        occasion={occasion}
        key={
          selection
            ? JSON.stringify([section.id, section.motion, section.delayMs])
            : section.id
        }
        data={sectionData(data, section)}
        attrs={{
          ...(selection && section.kind !== "envelope"
            ? {
                role: "button",
                tabIndex: 0,
                "aria-pressed": selection.selected === section.id,
                onClick: () => selection.select(section.id),
                onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selection.select(section.id);
                  }
                },
              }
            : {}),
          "data-section-id": section.id,
          "data-variant": section.variant,
          "data-motion-preview":
            selection && section.motion?.enabled ? "true" : undefined,
          style: sectionStyles(section),
        }}
        onOpen={() =>
          selection
            ? selection.select(section.id)
            : setOpened((ids) => [...ids, section.id])
        }
      />
    );
  });
}
export function Invitation({
  template,
  data = template.content,
  animate = false,
  selection,
}: {
  template: Template;
  data?: InvitationContent;
  animate?: boolean;
  selection?: Selection;
}) {
  const { theme, media, animation, sections } = template;
  const style = {
    color: theme.colors.ink,
    fontFamily: fonts[theme.typography.body].css,
    backgroundImage: 'url("' + media.background + '")',
    backgroundPosition: media.positionX + "% center",
    backgroundSize: media.widthPercent + "% 100%",
    "--heading-font": fonts[theme.typography.heading].css,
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
          occasion={template.occasion}
          selection={selection}
          key={template.metadata.id}
          sections={sections}
          data={data}
        />{" "}
      </div>
    </article>
  );
}

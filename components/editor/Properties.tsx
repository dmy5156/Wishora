import {
  singleName,
  type Occasion,
} from "../../features/invitation/schemas/occasions";
import { useState } from "react";
import { ContentExtras } from "./ContentExtras";
import { StyleControls, AnimationControls } from "./DesignControls";
import type { SectionPatch } from "./state";
const tabs = ["Content", "Style", "Animation"] as const;
import { useEditor } from "./useEditor";
import type { Field } from "./state";
import { Icon } from "./Icon";
import { controls } from "./controls";
import type { Section } from "../../features/invitation/schemas/template";

const labels: Record<Field, string> = {
  first: "First partner",
  second: "Second partner",
  heading: "Heading",
  date: "Wedding date",
  message: "Invitation message",
  venue: "Venue",
  address: "Address",
  envelopeLabel: "Envelope label",
  closing: "Closing message",
};
export { controls } from "./controls";
export function control(kind: Section["kind"], occasion: Occasion) {
  const base = controls[kind]!;
  const solo = singleName(occasion);
  const name =
    kind === "date" && occasion !== "wedding"
      ? "Event date"
      : solo && kind === "names"
        ? "Honoree"
        : solo && kind === "timeline"
          ? "Timeline"
          : base.name;
  return {
    ...base,
    name,
    fields: base.fields.filter((f) => !solo || f !== "second"),
  };
}
const limits = {
  first: 32,
  second: 32,
  message: 200,
  heading: 80,
  venue: 90,
  address: 180,
  envelopeLabel: 64,
  closing: 300,
  date: 10,
};
export function Properties({
  section,
  patch,
}: {
  section: Section;
  patch: (change: SectionPatch) => void;
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Content");
  const { inputValue, update, template, dispatch } = useEditor();
  const { name, fields, icon } = control(section.kind, template.occasion);
  const sections = template.sections;
  const position = sections.indexOf(section);
  return (
    <>
      <div className="property-title">
        <Icon name={icon} />
        {name}
      </div>
      {!section.visible && (
        <button
          className="show-section"
          onClick={() => patch({ visible: true })}
        >
          Hidden · Show section
        </button>
      )}
      <div
        className="inspector-tabs"
        role="tablist"
        aria-label="Section settings"
      >
        {tabs.map((name, i) => (
          <button
            key={name}
            id={"tab-" + name}
            role="tab"
            aria-selected={tab === name}
            aria-controls="settings-panel"
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              const next =
                tabs[
                  (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) %
                    tabs.length
                ];
              setTab(next);
              document.getElementById("tab-" + next)?.focus();
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div id="settings-panel" role="tabpanel" aria-labelledby={"tab-" + tab}>
        {tab === "Content" ? (
          <>
            {fields.map((field) => {
              const props = {
                value: inputValue(field, section),
                maxLength: limits[field],
                onChange: (
                  e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
                ) => {
                  update(field, e.target.value, section.id);
                },
              };
              return (
                <label key={field}>
                  {field === "first" && singleName(template.occasion)
                    ? template.occasion === "birthday"
                      ? "Birthday name"
                      : "Guest of honor"
                    : field === "date" && template.occasion !== "wedding"
                      ? "Event date"
                      : labels[field]}
                  {field === "message" || field === "closing" ? (
                    <textarea rows={4} {...props} />
                  ) : (
                    <input
                      type={field === "date" ? "date" : "text"}
                      {...props}
                    />
                  )}
                </label>
              );
            })}
            <ContentExtras section={section} />
          </>
        ) : tab === "Style" ? (
          <StyleControls section={section} patch={patch} />
        ) : (
          <AnimationControls section={section} patch={patch} />
        )}
      </div>
      <hr />
      <h2>Section order</h2>
      <div className="order">
        {[-1, 1].map((offset) => (
          <button
            key={offset}
            disabled={!sections[position + offset]}
            onClick={() =>
              dispatch({
                type: "move",
                id: section.id,
                offset: offset < 0 ? -1 : 1,
              })
            }
          >
            <Icon name={offset < 0 ? "up" : "down"} />
            Move {offset < 0 ? "up" : "down"}
          </button>
        ))}
      </div>
      <div className="order actions-row">
        <button
          disabled={sections.length >= 50}
          onClick={() =>
            dispatch({
              type: "duplicate",
              id: section.id,
              newId: section.kind + "-" + crypto.randomUUID(),
            })
          }
        >
          Duplicate
        </button>
        <button
          disabled={sections.length === 1}
          onClick={() => dispatch({ type: "remove", id: section.id })}
        >
          Remove
        </button>
      </div>
    </>
  );
}

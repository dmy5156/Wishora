"use client";
import { StudioPublish } from "../../components/projects/Publish";
import { useDraft } from "../../components/editor/Draft";
import { SaveStatus, DraftFiles } from "../../components/editor/DraftFiles";
import Link from "next/link";
import { useRef, useState } from "react";
import { useEditor } from "../../components/editor/useEditor";
import { Icon } from "../../components/editor/Icon";
import {
  controls,
  control,
  Properties,
} from "../../components/editor/Properties";
import { Invitation } from "../../features/invitation/engine/renderer";
import { registry } from "../../features/invitation/templates/registry";
import type { Section } from "../../features/invitation/schemas/template";
import "./studio.css";

export default function Studio() {
  const { cloud } = useDraft();
  const {
    title,
    selected,
    select,
    template,
    details,
    active,
    dispatch,
    dirty,
    canUndo,
    canRedo,
    error,
  } = useEditor();
  const [mobile, setMobile] = useState(false);
  const [panel, setPanel] = useState<"sections" | "properties" | null>(null);
  const [playing, play] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { sections } = template;
  const current = sections.find((s) => s.id === active) ?? sections[0];
  function togglePanel(next: typeof panel) {
    setPanel(next);
    if (!window.matchMedia("(max-width:960px)").matches) return;
    requestAnimationFrame(() => {
      if (next) {
        const target = document.getElementById(next);
        target?.scrollTo(0, 0);
        target?.focus({ preventScroll: true });
      } else if (panel) {
        document
          .querySelector<HTMLButtonElement>(`[aria-controls="${panel}"]`)
          ?.focus();
      }
    });
  }
  function choose(id: string) {
    dispatch({ type: "select", id });
    togglePanel("properties");
  }
  return (
    <main
      className="studio"
      data-panel={panel}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !playing && panel) togglePanel(null);
      }}
    >
      <header className="toolbar">
        <Link
          href={cloud ? "/dashboard" : "/"}
          prefetch={false}
          aria-label={cloud ? "Back to dashboard" : "Back to home"}
        >
          <Icon name="back" />
          <span>{cloud ? "Dashboard" : "Wishora"}</span>
        </Link>
        <div className="project">
          <input
            aria-label="Project title"
            value={title}
            placeholder="Untitled invitation"
            maxLength={80}
            onChange={(e) => dispatch({ type: "title", value: e.target.value })}
          />
          <Icon name="edit" />
        </div>
        <div className="history">
          <SaveStatus />
          <button
            disabled={!canUndo}
            onClick={() => dispatch({ type: "undo" })}
          >
            Undo
          </button>
          <button
            disabled={!canRedo}
            onClick={() => dispatch({ type: "redo" })}
          >
            Redo
          </button>
          <button
            disabled={!dirty && !error}
            onClick={() => {
              if (
                window.confirm(
                  "Reset the title, content and all template layouts to defaults? You can undo this.",
                )
              )
                dispatch({ type: "reset" });
            }}
          >
            Reset
          </button>
        </div>
        <button
          className="primary"
          onClick={() => {
            play(true);
            dialog.current?.showModal();
            dialog.current?.scrollTo(0, 0);
          }}
        >
          <Icon name="play" />
          Preview
        </button>
        <StudioPublish />
      </header>
      <aside tabIndex={-1} id="sections" aria-label="Templates and sections">
        <h2>Templates</h2>
        <div className="samples">
          {registry.templates.map(({ metadata, media }) => (
            <button
              key={metadata.id}
              aria-pressed={selected === metadata.id}
              onClick={() => select(metadata.id)}
            >
              <span
                style={{
                  backgroundImage: 'url("' + media.background + '")',
                  backgroundSize: media.widthPercent + "% 100%",
                  backgroundPositionX: media.positionX + "%",
                }}
              >
                {selected === metadata.id && <Icon name="check" />}
              </span>
              {metadata.title}
            </button>
          ))}
        </div>
        <hr />
        <h2>
          Sections <span className="count">{sections.length}</span>
        </h2>
        {sections.map((section) => {
          const { icon, name: label } = control(
            section.kind,
            template.occasion,
          );
          const number =
            sections.filter((s) => s.kind === section.kind).indexOf(section) +
            1;
          const name = number > 1 ? label + " " + number : label;
          return (
            <div
              className="layer"
              key={section.id}
              data-current={current.id === section.id}
            >
              <button
                aria-pressed={current.id === section.id}
                onClick={() => choose(section.id)}
              >
                <Icon name={icon} />
                {name}
              </button>
              <button
                aria-label={(section.visible ? "Hide " : "Show ") + name}
                onClick={() => {
                  dispatch({ type: "toggle", id: section.id });
                  if (
                    !section.visible &&
                    section.kind === "closing" &&
                    !details.closing
                  )
                    choose(section.id);
                }}
              >
                <Icon name={section.visible ? "eye" : "hidden"} />
              </button>
            </div>
          );
        })}
        <select
          className="add-section"
          aria-label="Add section"
          value=""
          disabled={sections.length >= 50}
          onChange={(e) => {
            const kind = e.target.value as Section["kind"];
            dispatch({
              type: "add",
              kind,
              newId: kind + "-" + crypto.randomUUID(),
            });
            togglePanel("properties");
          }}
        >
          <option value="" disabled>
            + Add section
          </option>
          {Object.keys(controls).map((kind) => (
            <option key={kind} value={kind}>
              {control(kind as Section["kind"], template.occasion).name}
            </option>
          ))}
        </select>
        <hr />
        <DraftFiles />
      </aside>
      <section className="workbench" aria-label="Live invitation">
        <div className="devices">
          <button aria-pressed={!mobile} onClick={() => setMobile(false)}>
            <Icon name="desktop" />
            Desktop
          </button>
          <button aria-pressed={mobile} onClick={() => setMobile(true)}>
            <Icon name="mobile" />
            Mobile
          </button>
        </div>
        <div className="viewport" data-mobile={mobile}>
          <Invitation
            template={template}
            data={details}
            selection={{ selected: current.id, select: choose }}
          />
        </div>
      </section>
      <aside tabIndex={-1} id="properties" aria-label="Properties">
        <h2>Properties</h2>
        {error && <p role="alert">{error}</p>}
        <Properties
          key={current.id}
          section={current}
          patch={(change) =>
            dispatch({ type: "patch", id: current.id, change })
          }
        />
      </aside>
      <div className="dock">
        {(["sections", "properties"] as const).map((key) => (
          <button
            key={key}
            aria-controls={key}
            aria-expanded={panel === key}
            onClick={() => togglePanel(panel === key ? null : key)}
          >
            <Icon
              name={
                panel === key
                  ? "close"
                  : key === "sections"
                    ? "layers"
                    : "settings"
              }
            />
            {key === "sections" ? "Sections" : "Properties"}
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label="Invitation preview"
        onClose={() => play(false)}
      >
        <button
          className="exit"
          aria-label="Close preview"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
        {playing && (
          <div className="viewport">
            <Invitation template={template} data={details} animate />
          </div>
        )}
      </dialog>
    </main>
  );
}

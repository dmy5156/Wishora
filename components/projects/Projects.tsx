"use client";
import type { ProjectQuery } from "../../lib/supabase/project-query";
import { Publish } from "./Publish";
import { ProjectDialog, type DialogState } from "./ProjectDialog";
import { LibraryTools, Pagination } from "./LibraryTools";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { registry } from "../../features/invitation/templates/registry";
import { decodeDraft, draftKey } from "../editor/persistence";
import type { Command } from "../../lib/supabase/cloud";
import { ProjectError, requestProject } from "./request";

import type { Summary } from "../../lib/supabase/dashboard";
import Link from "next/link";
import { DashIcon } from "../../app/dashboard/icons";

function Artwork({ id, label }: { id: string; label: string }) {
  const template = registry.templates.find((t) => t.metadata.id === id);
  return (
    <div aria-hidden className="dash-art" data-design={id}>
      <div
        style={
          template
            ? {
                backgroundImage: "url(" + template.media.background + ")",
                backgroundSize: template.media.widthPercent + "% 100%",
                backgroundPosition: template.media.positionX + "% center",
              }
            : {}
        }
      >
        <span>{label}</span>
      </div>
    </div>
  );
}
export function Projects({
  account,
  rows,
  publications,
  filters,
  matches,
  name,
  view,
  children,
}: {
  account: string;
  filters?: ProjectQuery;
  matches: number | null;
  name?: string;
  view: "overview" | "projects" | "drafts";
  children: React.ReactNode;
  rows: Summary[] | null;
  publications: {
    project_id: string;
    status: string;
    revision: number | null;
  }[];
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const locked = useRef(false);
  const filtered = filters && (filters.q || filters.status || filters.occasion);

  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [local, setLocal] = useState("");
  const [template, setTemplate] = useState(registry.templates[0].metadata.id);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setHydrated(true);
      try {
        const raw = localStorage.getItem(draftKey);
        if (raw) {
          decodeDraft(raw);
          setLocal(raw);
        }
      } catch {
        setError("Local draft unavailable. Open Studio to recover it.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  async function run(command: Command) {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      const next = await requestProject(account, command);
      if (command.action === "preview" && next) {
        setDialog({ mode: "preview", project: next });
        setPending(false);
        locked.current = false;
      } else if (command.action === "rename") {
        window.location.reload();
      } else if (next) router.push("/studio/" + next.id);
      else window.location.reload();
    } catch (e) {
      locked.current = false;
      setPending(false);
      setError(
        e instanceof ProjectError
          ? e.message
          : "Cloud unavailable. Please retry.",
      );
    }
  }
  function migrate() {
    try {
      if (localStorage.getItem(draftKey) !== local) {
        setError("The local draft changed. Reload before copying.");
        return;
      }
      const doc = decodeDraft(local);
      void run({
        action: "copy",
        title: doc.title.trim() || "My invitation",
        config: doc.template,
      });
    } catch {
      setError("Unable to read the local draft.");
    }
  }
  const overview = view === "overview";
  return (
    <>
      {dialog && (
        <ProjectDialog
          account={account}
          pending={pending}
          error={error}
          run={run}
          dialog={dialog}
          close={() => {
            setDialog(null);
            setError("");
          }}
        />
      )}
      <fieldset className="dash-content" disabled={!hydrated || pending}>
        <legend className="sr-only">Invitation projects</legend>
        <section className={overview ? "dash-hero" : "dash-heading"}>
          <div>
            {overview && <p className="dash-kicker">Your invitation studio</p>}
            <h1>
              {overview ? (
                <>
                  Welcome back
                  {name && (
                    <>
                      , <em>{name}</em>
                    </>
                  )}
                </>
              ) : view === "projects" ? (
                "All invitations"
              ) : (
                "Drafts"
              )}
            </h1>
            {overview && (
              <p>Start a new invitation or pick up where you left off.</p>
            )}
          </div>
          <div className="dash-create">
            <label>
              <span className="sr-only">Starting template</span>
              <select
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
              >
                {registry.templates.map((t) => (
                  <option value={t.metadata.id} key={t.metadata.id}>
                    {t.metadata.title}
                  </option>
                ))}
              </select>
              <DashIcon name="down" />
            </label>
            <button
              className="primary"
              onClick={() => run({ action: "create", templateId: template })}
            >
              <DashIcon name="plus" />
              Create project
            </button>
          </div>
        </section>
        {pending && (
          <p role="status" className="dash-alert">
            Working…
          </p>
        )}
        {local && (
          <div className="dash-local-copy">
            <p>
              Your local draft stays on this device. Copy it to your account,
              then upload photos in Studio.
            </p>
            <button onClick={migrate}>Copy local draft to cloud</button>
          </div>
        )}
        {children}
        {filters && <LibraryTools filters={filters} />}
        {filtered && rows?.length === 0 && (
          <p className="dash-alert" role="status">
            No invitations match your filters.
          </p>
        )}
        {!dialog && (error || !rows) && (
          <p className="dash-alert" role="alert">
            {error || "Unable to load cloud projects."}{" "}
            <button onClick={() => window.location.reload()}>Reload</button>
          </p>
        )}
        {!filtered && rows && rows.length === 0 && (
          <div className="dash-empty">
            <h2>
              {view === "drafts" ? "No drafts yet." : "No cloud projects yet."}
            </h2>
            <p>Choose a design to start your invitation.</p>
            <div className="dash-grid">
              {registry.templates.map((t) => (
                <button
                  className="dash-card"
                  key={t.metadata.id}
                  onClick={() =>
                    run({ action: "create", templateId: t.metadata.id })
                  }
                >
                  <Artwork id={t.metadata.id} label={t.metadata.title} />
                  <span>
                    {t.metadata.title}
                    <DashIcon name="arrow" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        {rows && rows.length > 0 && (
          <>
            <div className="dash-section">
              <h2>
                {overview
                  ? "Recently edited"
                  : filters
                    ? (matches ?? rows.length) +
                      " " +
                      (matches === 1 ? "invitation" : "invitations")
                    : "Latest edits"}
              </h2>
              {overview && (
                <Link href="/dashboard/projects">
                  View all <span aria-hidden>→</span>
                </Link>
              )}
            </div>
            <div className="dash-grid" data-display={filters?.display}>
              {rows.map((row) => {
                const { id, title, revision, template_id, status, updated_at } =
                  row;
                const href = "/studio/" + id;
                const release = publications.find((p) => p.project_id === id);
                const live = release?.status === "published";
                const design = registry.templates.find(
                  (t) => t.metadata.id === template_id,
                );
                return (
                  <article className="dash-card" key={id}>
                    <Artwork id={template_id} label={title} />
                    <span className="dash-badge">
                      {live
                        ? release.revision === revision
                          ? "Published"
                          : "Published · Unpublished changes"
                        : release
                          ? "Unpublished"
                          : status}
                    </span>
                    <a href={href} className="dash-title">
                      {title}
                    </a>
                    <p>
                      {design?.metadata.title ?? template_id} ·{" "}
                      <time dateTime={updated_at}>
                        Edited
                        {new Date(updated_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          timeZone: "UTC",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZoneName: "short",
                        })}
                      </time>
                    </p>
                    {filters && (
                      <div className="library-buttons">
                        <button
                          onClick={() =>
                            run({ action: "preview", id, revision })
                          }
                        >
                          Preview
                        </button>
                        <button
                          onClick={() => {
                            setError("");
                            setDialog({ mode: "rename", project: row });
                          }}
                        >
                          Rename
                        </button>
                      </div>
                    )}
                    <div className="dash-actions">
                      <a href={href} aria-label={"Edit " + title}>
                        <DashIcon name="pen" />
                        Edit
                      </a>
                      <button
                        onClick={() =>
                          run({ action: "duplicate", id, revision })
                        }
                      >
                        Duplicate
                      </button>
                      <Publish
                        project={{ account, id, revision }}
                        title={title}
                        dashboard
                        published={live}
                      />
                      <button
                        onClick={() => {
                          let warning = "";
                          try {
                            if (
                              Object.keys(localStorage).some((k) =>
                                k.startsWith(
                                  "wishora.pending." + account + "." + id + ".",
                                ),
                              )
                            )
                              warning =
                                "There are unsaved edits on this device. Recover them in Studio before deleting. ";
                          } catch {
                            warning = "Unable to check for unsaved edits. ";
                          }
                          if (
                            window.confirm(
                              warning +
                                "Delete “" +
                                title +
                                "” and its version history? This cannot be undone.",
                            )
                          )
                            void run({ action: "delete", id, revision });
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            {filters && matches !== null && (
              <Pagination filters={filters} count={matches} />
            )}
            <p className="dash-note">
              Duplicates include the design and text. Uploaded and local photos
              stay with the original.
            </p>
          </>
        )}
      </fieldset>
    </>
  );
}

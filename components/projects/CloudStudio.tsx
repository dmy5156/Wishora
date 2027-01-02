"use client";
import { ProjectMedia } from "../../features/invitation/media/cloud";
import { useRouter } from "next/navigation";
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { z } from "zod";
import type { CloudProject } from "../../lib/supabase/cloud";
import { Draft } from "../editor/Draft";
import { editorReducer, type DocumentState } from "../editor/state";
import { encodeDraft, decodeDraft } from "../editor/persistence";
import { ProjectError, requestProject } from "./request";

type Props = {
  account: string;
  id: string;
  project: CloudProject | null;
  children: ReactNode;
};
type Recovery = { key: string; document: DocumentState; revision: number };
const backup = z.object({ revision: z.int().positive(), draft: z.string() });
function content(doc: DocumentState) {
  return JSON.stringify([doc.title, doc.template]);
}
function fromRow(row: CloudProject): DocumentState {
  return {
    title: row.title,
    template: row.config,
    active: row.config.sections[0].id,
    layouts: {},
  };
}
export function CloudStudio(props: Props) {
  const { account, id, project } = props;
  const prefix = "wishora.pending." + account + "." + id + ".";
  const [options, setOptions] = useState<Recovery[]>();
  const [choice, setChoice] = useState<Recovery | null>();
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const drafts: Recovery[] = [];
      try {
        for (const key of Object.keys(localStorage).filter((k) =>
          k.startsWith(prefix),
        )) {
          try {
            const { draft, revision } = backup.parse(
              JSON.parse(localStorage.getItem(key) ?? ""),
            );
            const document = decodeDraft(draft);
            if (!project || content(document) !== content(fromRow(project)))
              drafts.push({ document, revision, key });
          } catch {
            setStorageError(true);
          }
        }
      } catch {
        setStorageError(true);
      }
      setOptions(drafts);
    });
    return () => {
      cancelled = true;
    };
  }, [prefix, project]);
  if (!options) return <p role="status">Checking local recovery…</p>;
  if (choice === undefined && (options.length || !project))
    return (
      <main className="mx-auto max-w-lg space-y-5 px-6 py-20">
        <h1 className="text-4xl">
          {options.length
            ? "Recover unsaved changes"
            : "Cloud project unavailable"}
        </h1>
        {options.map(({ key, document, revision }) => (
          <button
            key={key}
            className="primary block"
            onClick={() => setChoice({ key, document, revision })}
          >
            Recover {document.title || "untitled draft"} · revision {revision}
          </button>
        ))}
        {project ? (
          <button className="block underline" onClick={() => setChoice(null)}>
            Open cloud version and keep backups
          </button>
        ) : (
          <button
            className="block underline"
            onClick={() => window.location.reload()}
          >
            Retry loading
          </button>
        )}
        <a className="block underline" href="/dashboard">
          Back to dashboard
        </a>
      </main>
    );
  return (
    <Workspace
      {...props}
      recovery={choice ?? null}
      prefix={prefix}
      storageError={storageError}
    />
  );
}

function Workspace({
  project,
  id,
  account,
  children,
  recovery,
  prefix,
  storageError,
}: Props & {
  recovery: Recovery | null;
  prefix: string;
  storageError: boolean;
}) {
  const router = useRouter();
  const [state, dispatch] = useReducer(editorReducer, {
    past: [],
    future: [],
    present: recovery?.document ?? fromRow(project!),
  });
  const [base, setBase] = useState({
    revision: recovery?.revision ?? project!.revision,
    saved: project ? content(fromRow(project)) : "",
  });
  const [issue, setIssue] = useState(
    recovery && project && recovery.revision !== project.revision
      ? "Conflict"
      : "",
  );
  const [offline, setOffline] = useState(false);
  const [localError, setLocalError] = useState(storageError);
  const [busy, setBusy] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const key = useRef("");
  const { present } = state;
  const current = content(present);
  const dirty = current !== base.saved;
  useEffect(() => {
    function check() {
      setOffline(!navigator.onLine);
    }
    check();
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => {
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, []);
  // Each open tab journals its own changes before the network debounce.
  useEffect(() => {
    try {
      if (!key.current) key.current = prefix + crypto.randomUUID();
      if (dirty || busy || issue) {
        localStorage.setItem(
          key.current,
          JSON.stringify({
            draft: encodeDraft(present),
            revision: base.revision,
          }),
        );
      } else {
        localStorage.removeItem(key.current);
      }
    } catch {
      queueMicrotask(() => setLocalError(true));
    }
  }, [prefix, dirty, busy, issue, present, base.revision]);
  useEffect(() => {
    if (!dirty || busy || offline || issue || !present.title.trim()) return;
    const timer = setTimeout(async () => {
      setBusy(true);
      try {
        const saved = await requestProject(account, {
          action: "update",
          id,
          revision: base.revision,
          title: present.title,
          config: present.template,
        });
        if (!saved || saved.id !== id) throw new Error("Unexpected response");
        setBase({ revision: saved.revision, saved: current });
        if (recovery) clearRecovery(recovery);
      } catch (e) {
        setIssue(
          e instanceof ProjectError && e.status === 409
            ? "Conflict"
            : e instanceof ProjectError
              ? e.message
              : "Save error",
        );
      } finally {
        setBusy(false);
      }
    }, 750);
    return () => clearTimeout(timer);
  }, [
    account,
    id,
    base.revision,
    dirty,
    busy,
    offline,
    issue,
    current,
    present,
    recovery,
  ]);
  function discard() {
    if (
      !window.confirm(
        "Discard these local changes and reload the cloud version?",
      )
    )
      return;
    try {
      localStorage.removeItem(key.current);
      if (recovery) clearRecovery(recovery);
    } catch {
      queueMicrotask(() => setLocalError(true));
    }
    window.location.reload();
  }
  async function copy() {
    setCopying(true);
    try {
      const next = await requestProject(account, {
        action: "copy",
        title: present.title.trim() || "Recovered invitation",
        config: present.template,
      });
      if (!next) throw new Error("Copy failed");
      localStorage.removeItem(key.current);
      if (recovery) clearRecovery(recovery);
      router.push("/studio/" + next.id);
    } catch {
      setCopyError(true);
      setCopying(false);
    }
  }
  const conflict = issue === "Conflict";
  const status = offline
    ? "Offline"
    : conflict
      ? "Conflict"
      : issue || !present.title.trim()
        ? "Save error"
        : dirty || busy
          ? "Saving"
          : "Saved";
  return (
    <Draft.Provider
      value={{
        state,
        dispatch,
        cloud: true,
        publication: { account, id, revision: base.revision },
        saveStatus: status,
        retrySave: () => setIssue(""),
      }}
    >
      <ProjectMedia account={account} project={id}>
        <div inert={copying}>{children}</div>
      </ProjectMedia>
      {localError && (
        <p
          role="alert"
          className="fixed left-2 top-20 z-50 bg-white p-3 text-red-800"
        >
          Local recovery unavailable. Export JSON before leaving.
        </p>
      )}
      {(issue || !present.title.trim() || copying) && (
        <aside
          role="alert"
          className="fixed bottom-4 left-1/2 z-50 w-[94%] max-w-lg -translate-x-1/2 space-y-3 rounded-xl border border-stone-300 bg-white p-5 shadow-lg"
        >
          <p>
            {conflict
              ? "A newer revision exists or this project was deleted. Your edits have not overwritten it."
              : issue || "Enter a project title to save."}
          </p>
          {copyError && <p>Copy failed. Your edits are still open.</p>}
          {issue && (
            <div className="flex flex-wrap gap-4 underline">
              {!conflict && (
                <button disabled={copying} onClick={() => setIssue("")}>
                  Retry save
                </button>
              )}
              <button disabled={copying} onClick={copy}>
                {copying ? "Copying…" : "Save as new project"}
              </button>
              <button disabled={copying} onClick={discard}>
                Discard and reload
              </button>
            </div>
          )}
        </aside>
      )}
    </Draft.Provider>
  );
}
function clearRecovery(recovery: Recovery) {
  const raw = localStorage.getItem(recovery.key);
  if (
    raw ===
    JSON.stringify({
      draft: encodeDraft(recovery.document),
      revision: recovery.revision,
    })
  )
    localStorage.removeItem(recovery.key);
}

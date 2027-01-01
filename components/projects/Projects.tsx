"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { registry } from "../../features/invitation/templates/registry";
import { decodeDraft, draftKey } from "../editor/persistence";
import type { CloudProject, Command } from "../../lib/supabase/cloud";
import { ProjectError, requestProject } from "./request";

type Summary = Pick<CloudProject, "id" | "title" | "revision">;
export function Projects({
  account,
  rows,
}: {
  account: string;
  rows: Summary[] | null;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [local, setLocal] = useState("");
  const [template, setTemplate] = useState(registry.templates[0].metadata.id);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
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
    setPending(true);
    setError("");
    try {
      const next = await requestProject(account, command);
      if (next) router.push("/studio/" + next.id);
      else window.location.reload();
    } catch (e) {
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
  return (
    <fieldset disabled={pending} className="mb-8 space-y-4 disabled:opacity-70">
      <legend className="mb-3 text-xl">Cloud invitations</legend>
      <label className="block">
        Starting template
        <select
          className="mt-1 block w-full rounded-lg border border-stone-300 bg-white p-3"
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
        >
          {registry.templates.map((t) => (
            <option value={t.metadata.id} key={t.metadata.id}>
              {t.metadata.title}
            </option>
          ))}
        </select>
      </label>
      <button
        className="primary w-full"
        onClick={() => run({ action: "create", templateId: template })}
      >
        Create project
      </button>
      {local && (
        <div className="rounded-lg bg-[#f4efe5] p-4">
          <p>
            Keep your local draft and copy its current invitation to your
            account. In Studio, use Upload local photos to copy your images.
          </p>
          <button className="mt-2 underline" onClick={migrate}>
            Copy local draft to cloud
          </button>
        </div>
      )}
      <p className="text-sm">
        Uploaded and local photos are excluded from duplicates.
      </p>
      {pending && <p role="status">Working…</p>}
      {(error || !rows) && (
        <p role="alert">
          {error || "Unable to load cloud projects."}{" "}
          <button
            className="underline"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
        </p>
      )}
      {rows?.length === 0 && <p>No cloud projects yet.</p>}
      {rows?.map(({ id, title, revision }) => (
        <div className="border-t border-stone-300 pt-3" key={id}>
          <a
            className="block break-words text-lg font-semibold underline"
            href={"/studio/" + id}
          >
            {title}
          </a>
          <div className="mt-2 flex gap-5 text-sm">
            <button onClick={() => run({ action: "duplicate", id, revision })}>
              Duplicate
            </button>
            <button
              className="text-red-800"
              onClick={() => {
                if (
                  window.confirm(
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
        </div>
      ))}
    </fieldset>
  );
}

import { useEffect, useRef, useState } from "react";
import { Invitation } from "../../features/invitation/engine/renderer";
import { ProjectMedia } from "../../features/invitation/media/cloud";
import type { CloudProject, Command } from "../../lib/supabase/cloud";
import type { Summary } from "../../lib/supabase/dashboard";

export type DialogState =
  | { mode: "rename"; project: Summary }
  | { mode: "preview"; project: CloudProject };
export function ProjectDialog({
  dialog,
  close,
  run,
  pending,
  error,
  account,
}: {
  dialog: DialogState;
  close: () => void;
  run: (command: Command) => Promise<void>;
  pending: boolean;
  error: string;
  account: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(dialog.project.title);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const { id, revision } = dialog.project;
  return (
    <dialog
      ref={ref}
      className="library-dialog"
      aria-labelledby="project-dialog-heading"
      onCancel={(e) => {
        if (pending) e.preventDefault();
      }}
      onClose={close}
    >
      <div className="library-dialog-head">
        <h2 id="project-dialog-heading">
          {dialog.mode === "rename" ? "Rename project" : "Private preview"}
        </h2>
        <button
          aria-label="Close"
          disabled={pending}
          onClick={() => ref.current?.close()}
        >
          ×
        </button>
      </div>
      {dialog.mode === "preview" ? (
        <>
          <ProjectMedia account={account} project={id}>
            <div className="library-preview">
              <Invitation template={dialog.project.config} animate />
            </div>
          </ProjectMedia>
          <a href={"/studio/" + id} className="primary">
            Continue editing
          </a>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run({ action: "rename", id, revision, title: title.trim() });
          }}
        >
          <label>
            New title
            <input
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button
            disabled={
              pending || !title.trim() || title.trim() === dialog.project.title
            }
            className="primary"
          >
            {pending ? "Saving…" : "Save name"}
          </button>
        </form>
      )}
    </dialog>
  );
}

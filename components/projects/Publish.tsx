"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useDraft } from "../editor/Draft";
import { draftKey, encodeDraft, decodeDraft } from "../editor/persistence";
import {
  mediaReferences,
  useCloudMedia,
} from "../../features/invitation/media/cloud";
import type { Review } from "../../lib/publications/service";
import { slugSchema } from "../../lib/publications/slug";
import { invitationUrl } from "../../lib/publications/sharing";
import { Share } from "./Share";
import styles from "./publish.module.css";

type Project = { account: string; id: string; revision: number };
type Props = {
  project: Project;
  title: string;
  dashboard?: boolean;
  published?: boolean;
  save?: string;
  uploading?: boolean;
};

function Modal({
  close,
  busy,
  children,
}: {
  close: () => void;
  busy: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className={styles.modal}
      aria-label="Invitation publishing"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className={styles.top}>
        <strong>WISHORA</strong>
        <button
          type="button"
          disabled={busy}
          onClick={close}
          aria-label="Close publishing"
        >
          ×
        </button>
      </div>
      {children}
    </dialog>,
    document.body,
  );
}

export function StudioPublish() {
  const router = useRouter();
  const {
    publication,
    saveStatus,
    state: { present, error: invalid },
  } = useDraft();
  const media = useCloudMedia();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  if (publication)
    return (
      <Publish
        project={publication}
        title={present.title}
        save={invalid ? "Invalid draft" : saveStatus}
        uploading={mediaReferences(present.template).some(
          (src) => media?.states[src]?.status === "pending",
        )}
      />
    );
  function migrate() {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw === null) localStorage.setItem(draftKey, encodeDraft(present));
      else if (
        encodeDraft(decodeDraft(raw)) !==
        encodeDraft(decodeDraft(encodeDraft(present)))
      )
        throw new Error("Changed");
      router.push("/dashboard");
    } catch {
      setError(
        "Could not verify the local draft. Save it in Studio before continuing.",
      );
    }
  }
  return (
    <>
      <button className={styles.trigger} onClick={() => setOpen(true)}>
        Publish
      </button>
      {open && (
        <Modal close={() => setOpen(false)} busy={false}>
          <h2>Publish your invitation</h2>
          <p>
            Sign in and choose “Copy local draft to cloud” on your dashboard.
            Upload any device photos in Studio before publishing. Your local
            draft stays on this device.
          </p>
          {invalid && <p role="alert">Correct the draft before continuing.</p>}
          {saveStatus !== "Saved" && (
            <p role="status">{saveStatus} · Waiting for a saved local draft.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="primary"
            disabled={!!invalid || saveStatus !== "Saved"}
            onClick={migrate}
          >
            Continue to dashboard
          </button>
        </Modal>
      )}
    </>
  );
}

export function Publish(props: Props) {
  const [mode, setMode] = useState<"publish" | "share">();
  return (
    <>
      <button
        className={props.dashboard ? undefined : styles.trigger}
        onClick={() => setMode("publish")}
      >
        Publish
      </button>
      {props.dashboard && props.published && (
        <button onClick={() => setMode("share")}>Share</button>
      )}
      {mode && (
        <Panel
          {...props}
          sharing={mode === "share"}
          close={() => setMode(undefined)}
        />
      )}
    </>
  );
}

function pending({ account, id }: Project) {
  try {
    return Object.keys(localStorage).some((k) =>
      k.startsWith("wishora.pending." + account + "." + id + "."),
    );
  } catch {
    return true;
  }
}

function Panel({
  project,
  title,
  save = "Saved",
  uploading,
  dashboard,
  sharing,
  close,
}: Props & { close: () => void; sharing: boolean }) {
  const router = useRouter();
  const [review, setReview] = useState<Review>();
  const [refresh, recheck] = useState(0);
  const [failed, setFailed] = useState(false);
  const [input, setInput] = useState("");
  const [check, setCheck] = useState<{
    slug: string;
    message: string;
    ok: boolean;
  }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const { id, revision, account } = project;
  const endpoint = "/api/publications?review=1&projectId=" + id;
  const state = review?.state;
  const live = state?.status === "published";
  const candidate = slugSchema.safeParse(input);
  const slug = state?.slug ?? candidate.data;
  const url = invitationUrl(review?.origin ?? null, slug);
  const saved = save === "Saved";
  const stale = review && review.revision !== revision;
  const unsaved = dashboard && pending(project);
  // A second tab may have revoked this link while the dialog was open.
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    async function checkStatus() {
      try {
        const response = await fetch("/api/publications?projectId=" + id, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Status unavailable");
        const latest = await response.json();
        if (
          !controller.signal.aborted &&
          latest.generation !== state?.generation
        ) {
          setReview(undefined);
          recheck((n) => n + 1);
          if (dashboard) router.refresh();
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    window.addEventListener("focus", checkStatus);
    return () => {
      controller.abort();
      window.removeEventListener("focus", checkStatus);
    };
  }, [live, id, state?.generation, dashboard, router]);
  const available =
    !!state?.slug || (!!slug && check?.slug === slug && check.ok);
  const ready =
    review &&
    (!live || state.revision !== revision) &&
    !stale &&
    saved &&
    !uploading &&
    !unsaved &&
    !review.readiness &&
    available;
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Review failed");
        const next: Review = await response.json();
        if (!controller.signal.aborted) {
          setReview(next);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [endpoint, revision, refresh, uploading, saved]);
  useEffect(() => {
    if (!slug || state?.slug) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(endpoint + "&candidate=" + slug, {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(30000),
          ]),
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Availability failed");
        const { available } = await response.json();
        if (!controller.signal.aborted)
          setCheck({
            slug,
            ok: available === true,
            message: available
              ? "Address available"
              : "Address taken or reserved. Choose another.",
          });
      } catch {
        if (!controller.signal.aborted)
          setCheck({
            slug,
            ok: false,
            message: "Could not check availability. Retry checks.",
          });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [slug, state?.slug, endpoint, refresh]);
  function retry() {
    setReview(undefined);
    setCheck(undefined);
    setFailed(false);
    recheck((n) => n + 1);
  }
  async function submit(action: "publish" | "unpublish") {
    if (lock.current || !state || !slug || !review || failed) return;
    if (action === "publish" && !ready) return;
    if (action === "publish" && dashboard && pending(project)) {
      setError(
        "A local edit is waiting to be saved. Open Studio to review it.",
      );
      return;
    }
    if (
      action === "unpublish" &&
      (!live ||
        !window.confirm(
          "Unpublish this invitation? Guests will lose access to the invitation and photos.",
        ))
    )
      return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const key = JSON.stringify([
        id,
        action,
        slug,
        review.revision,
        state.generation,
      ]);
      if (attempt.current?.key !== key)
        attempt.current = { key, id: crypto.randomUUID() };
      const result = await fetch("/api/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Wishora": "studio" },
        body: JSON.stringify({
          action,
          slug,
          projectId: id,
          account,
          expectedRevision: review.revision,
          expectedGeneration: state.generation,
          requestId: attempt.current.id,
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (!result.ok) {
        setError(
          result.status === 409
            ? "The address or project changed. Review the latest status before trying again."
            : result.status === 422
              ? "Check the address, invitation and photo uploads."
              : "Publication request failed. Check your account and try again.",
        );
      } else {
        setMessage(
          action === "unpublish"
            ? "Invitation unpublished."
            : live
              ? "Invitation republished."
              : "Invitation published.",
        );
        if (dashboard) router.refresh();
      }
    } catch {
      setError(
        "Could not confirm the result. Check publication status before retrying.",
      );
    } finally {
      retry();
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal close={close} busy={busy}>
      <h2>{title || "Untitled invitation"}</h2>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {failed ? (
        <p role="alert">Could not verify this invitation.</p>
      ) : !state || !review ? (
        <p role="status">Checking publication…</p>
      ) : (
        <>
          <p>
            <strong>
              {live
                ? "Published"
                : state.status === "never"
                  ? "Not published"
                  : "Unpublished"}
            </strong>
            {live && (state.revision !== revision || !saved || stale)
              ? " · Unpublished changes"
              : ""}
          </p>
          {!sharing && !state.slug && (
            <>
              <label>
                Custom address
                <input
                  placeholder="our-celebration"
                  maxLength={64}
                  autoCapitalize="none"
                  value={input}
                  disabled={busy}
                  onChange={(e) => {
                    setInput(e.target.value);
                  }}
                />
              </label>
              <small role="status">
                {!slug
                  ? "Use 3–64 letters, digits or single hyphens. The address is fixed after publishing."
                  : check?.slug === slug
                    ? check.message
                    : "Checking address…"}
              </small>
            </>
          )}
          {live && state.revision === revision && saved && !stale && (
            <small>The public invitation is up to date.</small>
          )}
          {live && url && !busy ? (
            <Share key={url} url={url} />
          ) : !review.origin ? (
            <p role="alert">
              Sharing unavailable. Configure the canonical site URL.
            </p>
          ) : !state.slug && url ? (
            <div className={styles.url}>{url}</div>
          ) : null}
          {sharing && !live && (
            <p>Sharing is unavailable until this invitation is published.</p>
          )}
          {!sharing && (
            <>
              <section className={styles.checks}>
                <h3>Publishing checks</h3>
                <p>
                  {save === "Invalid draft"
                    ? "Correct invalid edits in Studio."
                    : !saved
                      ? save + " · Wait for Studio to save before publishing."
                      : stale
                        ? "Draft changed. Reload the project before publishing."
                        : unsaved
                          ? "Unsaved edits on this device. Recover them in Studio first."
                          : "Saved draft · revision " + revision}
                </p>
                <p>
                  {uploading
                    ? "Photo upload in progress."
                    : review.readiness || "Configuration and photos verified"}
                </p>
              </section>
              <small>
                Anyone with the link can view the invitation and photos. Draft
                edits stay private until you republish.
              </small>
              <div className={styles.actions}>
                <button
                  className="primary"
                  disabled={busy || !ready}
                  onClick={() => submit("publish")}
                >
                  {busy
                    ? "Updating…"
                    : live
                      ? "Republish"
                      : "Publish invitation"}
                </button>
                {live && (
                  <button disabled={busy} onClick={() => submit("unpublish")}>
                    Unpublish
                  </button>
                )}
              </div>
            </>
          )}
          {review.history.length > 0 && (
            <details>
              <summary>Version history ({review.history.length})</summary>
              <ol>
                {review.history.map((item) => (
                  <li key={item.version}>
                    <strong>
                      Version {item.version}
                      {state.version === item.version ? " · Live" : ""}
                    </strong>{" "}
                    · revision {item.revision}
                    <br />
                    <time dateTime={item.created}>
                      {new Date(item.created).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>
      )}
      {(failed || review?.readiness || check?.ok === false) && (
        <button disabled={busy} onClick={retry}>
          Retry checks
        </button>
      )}
    </Modal>
  );
}

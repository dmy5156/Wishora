"use client";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { resolveMedia, type MediaResolver } from "./storage";
import type { Template } from "../schemas/template";

type Scope = { account: string; project: string };
type Progress = {
  status: "pending" | "ready" | "failed";
  percent: number;
  message?: string;
};
type Cloud = {
  resolve: MediaResolver;
  upload: (src: string, name?: string) => Promise<void>;
  states: Record<string, Progress>;
};
const Media = createContext<Cloud | null>(null);
export function useCloudMedia() {
  return useContext(Media);
}
async function api(
  scope: Scope,
  src: string,
  action: string,
  params: object = {},
) {
  const result = await fetch("/api/media", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Wishora": "studio" },
    body: JSON.stringify({
      ...scope,
      reference: src.slice(6),
      action,
      ...params,
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!result.ok)
    throw new Error(
      result.status === 413
        ? "Storage quota exceeded."
        : result.status === 409
          ? "Upload pending. Retry later."
          : result.status === 422
            ? "Image verification failed."
            : "Private storage unavailable.",
    );
  return result.json() as Promise<{
    asset: string;
    url: string;
    ready?: boolean;
  }>;
}
function put(url: string, file: Blob, progress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.timeout = 120000;
    request.setRequestHeader("Content-Type", file.type);
    request.upload.onprogress = (e) =>
      progress(Math.min(99, Math.round((100 * e.loaded) / file.size)));
    const fail = () => reject(new Error("Image transfer failed."));
    request.onerror = request.ontimeout = request.onabort = fail;
    request.onload = () =>
      request.status >= 200 && request.status < 300 ? resolve() : fail();
    request.send(file);
  });
}
export function ProjectMedia({
  account,
  project,
  children,
}: Scope & { children: ReactNode }) {
  const [states, setStates] = useState<Record<string, Progress>>({});
  const active = useRef(new Set<string>());
  const resolve = useCallback<MediaResolver>(
    async (src) => {
      if (!src.startsWith("local:")) return resolveMedia(src);
      try {
        const { url } = await api({ account, project }, src, "resolve");
        const response = await fetch(url, {
          cache: "no-store",
          credentials: "same-origin",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(30000),
        });
        if (response.ok) {
          const blob = await response.blob();
          setStates((current) =>
            current[src]?.status === "ready"
              ? current
              : { ...current, [src]: { status: "ready", percent: 100 } },
          );
          return blob;
        }
      } catch {
        // Original files remain available offline or while awaiting migration.
        return resolveMedia(src);
      }
      return resolveMedia(src);
    },
    [account, project],
  );
  async function upload(src: string, name = "Local photo") {
    if (active.current.has(src)) return;
    active.current.add(src);
    const update = (value: Progress) =>
      setStates((current) => ({ ...current, [src]: value }));
    const progress = (percent: number) =>
      update({ status: "pending", percent });
    progress(0);
    const scope = { account, project };
    try {
      const file = await resolveMedia(src);
      if (!(file instanceof Blob))
        throw new Error(
          "Open this project on the device containing the original photo.",
        );
      const attempt = await api(scope, src, "begin", {
        name,
        size: file.size,
        type: file.type,
      });
      if (!attempt.ready) {
        try {
          await put(attempt.url, file, progress);
        } catch (error) {
          await api(scope, src, "cancel", { asset: attempt.asset }).catch(
            () => undefined,
          );
          throw error;
        }
        await api(scope, src, "finish", { asset: attempt.asset });
      }
      update({ status: "ready", percent: 100 });
    } catch (error) {
      update({
        status: "failed",
        percent: 0,
        message: error instanceof Error ? error.message : "Upload failed.",
      });
    } finally {
      active.current.delete(src);
    }
  }
  return (
    <Media.Provider value={{ resolve, upload, states }}>
      {children}
    </Media.Provider>
  );
}

export function mediaReferences(template: Template) {
  return Array.from(
    new Set(
      [template.content, ...template.sections.map((s) => s.overrides)]
        .flatMap((c) => c?.photos?.map((p) => p.src) ?? [])
        .filter((src) => src.startsWith("local:")),
    ),
  );
}

export function MediaTransfers({ template }: { template: Template }) {
  const cloud = useCloudMedia();
  if (!cloud) return null;
  const refs = mediaReferences(template);
  if (!refs.length) return null;
  const failed = refs.filter((src) => cloud.states[src]?.status === "failed");
  const pending = refs.filter((src) => cloud.states[src]?.status === "pending");
  const ready = refs.filter((src) => cloud.states[src]?.status === "ready");
  async function migrate() {
    if (!cloud) return;
    for (const src of refs)
      if (cloud.states[src]?.status !== "ready") await cloud.upload(src);
  }
  return (
    <div className="my-3 space-y-2">
      <p className="field-note">
        Copy device photos to private project storage. The originals stay on
        this device.
      </p>
      <button
        className="add-section"
        disabled={!!pending.length || ready.length === refs.length}
        onClick={migrate}
      >
        Upload local photos
      </button>
      {refs.map((src, i) => {
        const state = cloud.states[src];
        if (!state) return null;
        return (
          <div key={src}>
            {state.status === "pending" && (
              <p role="status">
                Photo {i + 1} ·{" "}
                {state.percent === 99 ? "Verifying…" : state.percent + "%"}
              </p>
            )}
            {state.status === "failed" && (
              <p role="alert">
                Photo {i + 1} · {state.message}{" "}
                <button className="underline" onClick={() => cloud.upload(src)}>
                  Retry upload
                </button>
              </p>
            )}
          </div>
        );
      })}
      <p role="status">
        {ready.length > 0 &&
          ready.length +
            (ready.length === 1
              ? " private photo ready"
              : " private photos ready")}
        {failed.length > 0 && " · " + failed.length + " failed"}
      </p>
    </div>
  );
}

"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { LibraryAsset } from "../../../lib/supabase/dashboard";
import { resolveMedia } from "../../../features/invitation/media/storage";
import { bytes } from "../../../lib/media/bytes";

export function Library({
  assets,
  account,
}: {
  assets: LibraryAsset[];
  account: string;
}) {
  const [q, search] = useState("");
  const [status, filter] = useState("");
  const rows = assets.filter(
    (a) =>
      (!status || status === a.status) &&
      [a.original_filename, a.projects.title]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const active = new Set(
    assets
      .filter((a) => a.status !== "failed")
      .map((a) => a.project_id + a.reference_id),
  );
  if (!assets.length)
    return (
      <p className="account-box">
        No uploads yet. Add photos to a gallery in{" "}
        <Link className="underline" href="/dashboard/projects">
          your invitations
        </Link>
        .
      </p>
    );
  return (
    <>
      <div className="account-fields flex flex-wrap gap-4">
        <label>
          Search media
          <input
            type="search"
            placeholder="Filename or invitation"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          Status
          <select value={status} onChange={(e) => filter(e.target.value)}>
            <option value="">All statuses</option>
            <option value="ready">Ready</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </label>
      </div>
      <p className="my-4" role="status">
        {rows.length ? rows.length + " items" : "No matching media."}
      </p>
      <p className="dash-note">
        Pending uploads, recent files (24 hours) and photos in invitations or
        saved versions are protected.
      </p>
      <div className="dash-grid">
        {rows.map((a) => (
          <Card
            key={a.id}
            asset={a}
            account={account}
            retry={
              a.status === "failed" &&
              !active.has(a.project_id + a.reference_id)
            }
          />
        ))}
      </div>
    </>
  );
}
function Card({
  asset: a,
  account,
  retry,
}: {
  asset: LibraryAsset;
  account: string;
  retry: boolean;
}) {
  const router = useRouter();
  const [broken, setBroken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, report] = useState("");
  const lock = useRef(false);
  const url = "/api/media?asset=" + a.id;
  async function run(remove: boolean) {
    if (lock.current) return;
    if (
      remove &&
      !confirm(
        "Delete “" +
          a.original_filename +
          "”? Offline edits may still need it. This cannot be undone.",
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    report("");
    try {
      const headers = { "X-Wishora": "studio" };
      let response: Response;
      if (remove) {
        response = await fetch("/api/media", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "delete",
            asset: a.id,
            account,
            project: a.project_id,
            reference: a.reference_id,
          }),
        });
      } else {
        const blob = await resolveMedia("local:" + a.reference_id);
        if (!(blob instanceof Blob))
          return report("Retry on the device with the original photo.");
        response = await fetch(url, { method: "PUT", headers, body: blob });
      }
      if (!response.ok)
        return report(
          response.status === 409 && remove
            ? "Protected by an invitation, saved version or recent upload."
            : response.status === 413
              ? "Storage quota exceeded."
              : "Request failed. Refresh and try again.",
        );
      report(remove ? "Removed from library." : "Photo restored.");
      router.refresh();
    } catch {
      report("Unable to complete this request. Try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="account-box asset-card">
      <div className="asset-preview">
        {a.status === "ready" ? (
          broken ? (
            <button onClick={() => setBroken(false)}>Reload preview</button>
          ) : (
            <Image
              unoptimized
              width={480}
              height={320}
              src={url}
              alt={a.original_filename}
              onError={() => setBroken(true)}
            />
          )
        ) : (
          <span>
            {a.status === "pending" ? "Upload pending" : "Upload failed"}
          </span>
        )}
      </div>
      <h2>{a.original_filename}</h2>
      <p>
        {bytes(a.size_bytes)} · {a.status} ·{" "}
        {a.mime_type.split("/")[1].toUpperCase()}
      </p>
      <Link className="underline" href={"/studio/" + a.project_id}>
        {a.projects.title}
      </Link>
      <div className="flex gap-4 my-3">
        {retry && (
          <button disabled={busy} onClick={() => run(false)}>
            Retry upload
          </button>
        )}
        {a.status !== "pending" && (
          <button
            className="text-red-900"
            disabled={busy}
            onClick={() => run(true)}
          >
            Delete
          </button>
        )}
      </div>
      <p role="status">{busy ? "Working…" : message}</p>
    </article>
  );
}

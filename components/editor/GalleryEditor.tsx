import { useCloudMedia } from "../../features/invitation/media/cloud";
import { useState, useRef, useEffect } from "react";
import { MediaImage } from "../../features/invitation/media/MediaImage";
import {
  imageTypes,
  storeImages,
} from "../../features/invitation/media/storage";
import type { InvitationContent } from "../../features/invitation/schemas/template";

type Photos = NonNullable<InvitationContent["photos"]>;
const artwork = [
  { src: "/lake.webp", alt: "Lake Como" },
  { src: "/stationery.webp", alt: "Wedding stationery" },
];

export function GalleryEditor({
  photos,
  change,
}: {
  photos: Photos;
  change: (photos: Photos) => void;
}) {
  const cloud = useCloudMedia();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [photos],
  );
  async function upload(input: HTMLInputElement, index?: number) {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (!files.length) return;
    if (index === undefined && photos.length + files.length > 24) {
      setError("A gallery can contain up to 24 images.");
      return;
    }
    setBusy(true);
    setError("");
    const token = generation.current;
    try {
      const added: Photos = [];
      for (const src of await storeImages(files)) {
        added.push({
          src,
          alt:
            index === undefined
              ? "Invitation photo " + (photos.length + added.length + 1)
              : photos[index].alt,
        });
      }
      if (token === generation.current) {
        change(
          index === undefined
            ? [...photos, ...added]
            : photos.with(index, added[0]),
        );
        if (cloud)
          for (const [i, photo] of added.entries())
            await cloud.upload(photo.src, files[i].name);
      } else setError("The gallery changed. Please select the images again.");
    } catch (reason) {
      setError(
        reason instanceof Error && !(reason instanceof DOMException)
          ? reason.message
          : "Could not save the image. Check available browser storage.",
      );
    } finally {
      setBusy(false);
    }
  }
  function move(index: number, offset: number) {
    const next = photos.slice();
    next.splice(index, 1);
    next.splice(index + offset, 0, photos[index]);
    change(next);
  }
  return (
    <>
      <label>
        Upload images
        <input
          type="file"
          multiple
          accept={imageTypes.join(",")}
          disabled={busy || photos.length >= 24}
          onChange={(e) => upload(e.currentTarget)}
        />
      </label>
      <p className="field-note">
        JPEG, PNG or WebP · up to 5 MiB each.{" "}
        {cloud
          ? "Private uploads. Manage retries in Invitation files."
          : "Images stay in this browser."}
      </p>
      {busy && <p role="status">Saving images…</p>}
      {error && <p role="alert">{error}</p>}
      {photos.map((photo, i) => (
        <fieldset disabled={busy} key={i} className="photo-item">
          <legend>Photo {i + 1}</legend>
          <MediaImage {...photo} />
          {cloud && photo.src.startsWith("local:") && (
            <div>
              {cloud.states[photo.src]?.status === "pending" ? (
                <p role="status">
                  Uploading {cloud.states[photo.src].percent}%
                </p>
              ) : cloud.states[photo.src]?.status === "ready" ? (
                <p role="status">Private photo ready</p>
              ) : (
                <>
                  <p role="alert">{cloud.states[photo.src]?.message}</p>
                  <button onClick={() => cloud.upload(photo.src)}>
                    {cloud.states[photo.src]
                      ? "Retry photo"
                      : "Upload device photo"}
                  </button>
                </>
              )}
            </div>
          )}
          <label>
            Image
            <select
              value={photo.src}
              onChange={(e) =>
                change(photos.with(i, { ...photo, src: e.target.value }))
              }
            >
              {!artwork.some((a) => a.src === photo.src) && (
                <option value={photo.src}>
                  {cloud ? "Project photo" : "Local image"}
                </option>
              )}
              {artwork.map((a) => (
                <option key={a.src} value={a.src}>
                  {a.alt}
                </option>
              ))}
            </select>
          </label>
          <label>
            Replace image
            <input
              type="file"
              accept={imageTypes.join(",")}
              onChange={(e) => upload(e.currentTarget, i)}
            />
          </label>
          <label>
            Alternative text
            <input
              maxLength={150}
              value={photo.alt}
              onChange={(e) =>
                change(photos.with(i, { ...photo, alt: e.target.value }))
              }
            />
          </label>
          <div className="order">
            <button disabled={i === 0} onClick={() => move(i, -1)}>
              Earlier
            </button>
            <button
              disabled={i === photos.length - 1}
              onClick={() => move(i, 1)}
            >
              Later
            </button>
          </div>
          <button onClick={() => change(photos.filter((_, j) => j !== i))}>
            Remove photo
          </button>
        </fieldset>
      ))}
      <button
        className="add-section"
        disabled={busy || photos.length >= 24}
        onClick={() =>
          change([...photos, artwork[photos.length % artwork.length]])
        }
      >
        + Add photo
      </button>
    </>
  );
}

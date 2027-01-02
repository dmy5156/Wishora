"use client";
import { useCloudMedia } from "./cloud";
import Image from "next/image";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { publishedMedia } from "./published";
import { resolveMedia, type MediaResolver } from "./storage";

const Guest = createContext<MediaResolver | null>(null);

export function PublishedMediaProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const resolver = useMemo(() => publishedMedia(slug), [slug]);
  return (
    <Guest.Provider key={slug} value={resolver}>
      {children}
    </Guest.Provider>
  );
}

export function MediaImage({ src, alt }: { src: string; alt: string }) {
  const guest = useContext(Guest);
  const cloud = useCloudMedia();
  const [attempt, retry] = useState(0);
  return (
    <ResolvedImage
      key={src + ":" + attempt}
      resolve={guest ?? cloud?.resolve ?? resolveMedia}
      retry={guest ? () => retry((n) => n + 1) : undefined}
      src={src}
      alt={alt}
    />
  );
}
function ResolvedImage({
  src,
  alt,
  resolve,
  retry,
}: {
  src: string;
  alt: string;
  resolve: MediaResolver;
  retry?: () => void;
}) {
  const placeholder = useRef<HTMLSpanElement>(null);
  const guest = !!retry;
  const [url, setUrl] = useState<string | null | undefined>(
    src.startsWith("/") ? src : undefined,
  );
  useEffect(() => {
    if (src.startsWith("/")) return;
    let disposed = false;
    let temporary: string | undefined;
    const load = () =>
      resolve(src)
        .then((result) => {
          if (disposed) return;
          if (result instanceof Blob) {
            temporary = URL.createObjectURL(result);
            setUrl(temporary);
          } else setUrl(result ?? null);
        })
        .catch(() => {
          if (!disposed) setUrl(null);
        });
    const observer =
      guest &&
      placeholder.current &&
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                observer?.disconnect();
                void load();
              }
            },
            { rootMargin: "400px" },
          )
        : null;
    if (observer && placeholder.current) observer.observe(placeholder.current);
    else void load();
    return () => {
      observer?.disconnect();
      disposed = true;
      if (temporary) URL.revokeObjectURL(temporary);
    };
  }, [src, resolve, guest]);
  if (!url)
    return (
      <span ref={placeholder} className="media-placeholder">
        <span role="img" aria-label={alt}>
          {url === null ? "Image unavailable" : "Loading image…"}
        </span>
        {url === null && retry && (
          <button type="button" onClick={retry}>
            Retry image
          </button>
        )}
      </span>
    );
  return (
    <Image
      unoptimized
      src={url}
      alt={alt}
      width={480}
      height={480}
      onError={() => setUrl(null)}
    />
  );
}

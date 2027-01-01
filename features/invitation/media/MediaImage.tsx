"use client";
import { useCloudMedia } from "./cloud";
import Image from "next/image";
import { useEffect, useState } from "react";
import { resolveMedia } from "./storage";

export function MediaImage({ src, alt }: { src: string; alt: string }) {
  return <ResolvedImage key={src} src={src} alt={alt} />;
}
function ResolvedImage({ src, alt }: { src: string; alt: string }) {
  const resolve = useCloudMedia()?.resolve ?? resolveMedia;
  const [url, setUrl] = useState<string | null | undefined>(
    src.startsWith("/") ? src : undefined,
  );
  useEffect(() => {
    if (src.startsWith("/")) return;
    let disposed = false;
    let temporary: string | undefined;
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
    return () => {
      disposed = true;
      if (temporary) URL.revokeObjectURL(temporary);
    };
  }, [src, resolve]);
  if (!url)
    return (
      <span className="media-placeholder" role="img" aria-label={alt}>
        {url === null ? "Image unavailable" : "Loading image…"}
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

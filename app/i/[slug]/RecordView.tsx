"use client";
import { useEffect, useRef } from "react";

export function RecordView({ slug }: { slug: string }) {
  const recorded = useRef(false);
  useEffect(() => {
    function record() {
      if (recorded.current || document.visibilityState !== "visible") return;
      recorded.current = true;
      void fetch("/api/publications/" + slug + "/view", {
        method: "POST",
        headers: { "X-Wishora": "view" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        mode: "same-origin",
        redirect: "error",
        keepalive: true,
      }).catch(() => undefined);
    }
    record();
    document.addEventListener("visibilitychange", record);
    return () => document.removeEventListener("visibilitychange", record);
  }, [slug]);
  return null;
}

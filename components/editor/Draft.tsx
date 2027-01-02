"use client";
import { useSelectedLayoutSegment } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { editorReducer, initialEditor } from "./state";
import { draftKey, encodeDraft, decodeDraft } from "./persistence";

export const Draft = createContext<
  | (ReturnType<typeof useDraftState> & {
      cloud?: boolean;
      publication?: { account: string; id: string; revision: number };
    })
  | null
>(null);
type Save = {
  status: "Loading" | "Saved" | "Save error" | "Recovery error";
  snapshot: string;
};
function useDraftState() {
  const [state, dispatch] = useReducer(editorReducer, undefined, () =>
    initialEditor(),
  );
  const lastStored = useRef<string | null>(null);
  const snapshot = encodeDraft(state.present);
  const [save, setSave] = useState<Save>({ status: "Loading", snapshot: "" });
  const [retry, requestRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const stored = localStorage.getItem(draftKey);
        lastStored.current = stored;
        const document =
          stored === null ? initialEditor().present : decodeDraft(stored);
        if (stored !== null) dispatch({ type: "restore", document });
        setSave({ status: "Saved", snapshot: encodeDraft(document) });
      } catch {
        // Leave unreadable or newer drafts intact until the user explicitly replaces them.
        setSave({ status: "Recovery error", snapshot: "" });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const blocked = save.status === "Loading" || save.status === "Recovery error";
  const changed = snapshot !== save.snapshot;
  useEffect(() => {
    if (blocked || !changed) return;
    function flush() {
      clearTimeout(timer);
      try {
        // A stale tab must not silently replace a newer or cleared draft.
        const stored = localStorage.getItem(draftKey);
        if (stored !== lastStored.current && stored !== snapshot) {
          setSave({ status: "Recovery error", snapshot: "" });
          return;
        }
        localStorage.setItem(draftKey, snapshot);
        lastStored.current = snapshot;
        setSave({ status: "Saved", snapshot });
      } catch {
        setSave({ status: "Save error", snapshot });
      }
    }
    const timer = setTimeout(flush, 400);
    function onVisibility() {
      if (document.hidden) flush();
    }
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [snapshot, changed, blocked, retry]);

  function retrySave() {
    if (save.status === "Recovery error") {
      try {
        const stored = localStorage.getItem(draftKey);
        if (
          !window.confirm(
            "The local draft changed elsewhere or could not be read. Replace it with the current invitation?",
          )
        )
          return;
        lastStored.current = stored;
      } catch {
        // Storage remains inaccessible. Keep recovery blocked.
        return;
      }
    }
    setSave({ status: "Saved", snapshot: "" });
    requestRetry((n) => n + 1);
  }
  return {
    state,
    dispatch,
    retrySave,
    saveStatus: !blocked && changed ? "Saving" : save.status,
  };
}
export function DraftProvider({ children }: { children: ReactNode }) {
  const segment = useSelectedLayoutSegment();
  return segment === "i" ? children : <LocalDraft>{children}</LocalDraft>;
}
function LocalDraft({ children }: { children: ReactNode }) {
  const draft = useDraftState();
  return <Draft.Provider value={draft}>{children}</Draft.Provider>;
}
export function useDraft() {
  const draft = useContext(Draft);
  if (!draft) throw new Error("DraftProvider required");
  return draft;
}

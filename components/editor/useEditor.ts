import { useRef, useState } from "react";
import { registry } from "../../features/invitation/templates/registry";
import type { InvitationContent } from "../../features/invitation/schemas/template";

type Mode = "edit" | "preview" | "help";
type Edits = Partial<
  Pick<InvitationContent, "first" | "second" | "message" | "venue" | "date">
>;
const defaultId = "blush-garden";

export function useEditor() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>("edit");
  const [selected, select] = useState(defaultId);
  const [edits, setEdits] = useState<Edits>({});
  const [play, setPlay] = useState(0);
  const template = registry.get(selected);
  const details = { ...template.content, ...edits };

  function replay() {
    setPlay((n) => n + 1);
  }
  function open(view: Mode, id = defaultId) {
    select(id);
    setMode(view);
    replay();
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  function update(key: keyof Edits, value: string) {
    setEdits((previous) => ({ ...previous, [key]: value }));
  }
  return {
    dialog,
    mode,
    selected,
    template,
    details,
    play,
    replay,
    open,
    update,
  };
}

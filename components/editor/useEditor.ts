import { useRef, useState } from "react";
import { useDraft } from "./Draft";
import { isDirty, type Field } from "./state";
type Mode = "edit" | "preview" | "help";
const defaultId = "blush-garden";

export function useEditor() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>("edit");
  const { state, dispatch } = useDraft();
  const { template, title, active } = state.present;
  const selected = template.metadata.id;
  const details = template.content;
  function select(id: string) {
    dispatch({ type: "template", id });
  }
  function update(field: Field, value: string, id?: string) {
    dispatch({ type: "edit", field, value, id });
  }
  function inputValue(
    field: Field,
    section?: (typeof template.sections)[number],
  ) {
    return state.pending?.field === field
      ? state.pending.value
      : (section?.overrides?.[field] ?? details[field] ?? "");
  }
  const [play, setPlay] = useState(0);
  function replay() {
    setPlay((n) => n + 1);
  }
  function open(view: Mode, id = defaultId) {
    if (view !== "help") select(id);
    setMode(view);
    replay();
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  return {
    dispatch,
    select,
    title,
    active,
    inputValue,
    error: state.error,
    dirty: isDirty(state),
    canUndo: !!state.past.length,
    canRedo: !!state.future.length,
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

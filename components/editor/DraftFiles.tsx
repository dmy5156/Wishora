import { MediaTransfers } from "../../features/invitation/media/cloud";
import { useState } from "react";
import { useDraft } from "./Draft";
import { configurationSchema, parseImport } from "./persistence";

export function SaveStatus() {
  const { saveStatus, retrySave, cloud } = useDraft();
  return (
    <span role="status">
      {saveStatus}
      {!cloud && saveStatus.endsWith("error") && (
        <button type="button" onClick={retrySave}>
          {saveStatus === "Recovery error" ? "Replace draft" : "Retry"}
        </button>
      )}
    </span>
  );
}
export function DraftFiles() {
  const { state, dispatch } = useDraft();
  const [error, setError] = useState("");
  const template = state.present.template;
  function download() {
    const result = configurationSchema.safeParse(template);
    if (!result.success) {
      setError("The current configuration is invalid.");
      return;
    }
    setError("");
    const link = document.createElement("a");
    const blob = new Blob([JSON.stringify(result.data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = template.metadata.id + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function load(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      setError("Choose a JSON file smaller than 16 MiB.");
      return;
    }
    try {
      const template = parseImport(await file.text());
      dispatch({ type: "import", template });
      setError("");
    } catch {
      setError(
        "Invalid invitation JSON or unsupported template version. Your draft was kept.",
      );
    }
  }
  return (
    <div className="draft-files">
      <h2>Invitation files</h2>
      <MediaTransfers template={template} />
      <p className="field-note">
        JSON exports contain the current invitation configuration. Local image
        files are not included. On another device, replace missing images.
      </p>
      <button className="add-section" onClick={download}>
        Export JSON
      </button>
      <label>
        Import JSON
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => load(e.currentTarget)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

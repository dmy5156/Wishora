"use client";
import { occasions } from "../../../features/invitation/schemas/occasions";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Invitation } from "../../../features/invitation/engine/renderer";
import type { Template } from "../../../features/invitation/schemas/template";
import { useDraft } from "../../../components/editor/Draft";
import { requestProject } from "../../../components/projects/request";
export function Preview({
  template,
  premium,
  description,
  account,
}: {
  template: Template;
  premium: boolean;
  description: string;
  account?: string;
}) {
  const { id, title } = template.metadata;
  const { dispatch, saveStatus } = useDraft();
  const router = useRouter();
  const [play, replay] = useState(0);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [error, setError] = useState("");
  async function start() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    if (!account) {
      dispatch({ type: "template", id });
      router.push("/studio");
      return;
    }
    try {
      const project = await requestProject(account, {
        action: "create",
        templateId: id,
      });
      if (!project) throw new Error("Could not create a project.");
      router.push("/studio/" + project.id);
    } catch (e) {
      locked.current = false;
      setBusy(false);
      setError(e instanceof Error ? e.message : "Please try again.");
    }
  }
  return (
    <div className="grid md:grid-cols-2 items-center gap-9 mx-auto max-w-5xl">
      <div className="md:order-last">
        <p className="capitalize tracking-wider">
          {occasions[template.occasion]} · {premium ? "Premium" : "Free"}
        </p>
        <h1 className="text-6xl my-5">{title}</h1>
        <p>{description}</p>
        <p className="my-5 text-sm">
          {account
            ? "Create a new project in your account."
            : "Open in local Studio. Your edits are kept separately when you change occasions."}
        </p>
        <div className="flex gap-5 flex-wrap items-center">
          <button
            className="primary disabled:opacity-60"
            disabled={busy || (!account && saveStatus === "Loading")}
            onClick={start}
          >
            {busy ? "Opening Studio…" : "Use template"}
          </button>
          <button
            className="underline underline-offset-4"
            onClick={() => replay(play + 1)}
          >
            Replay preview
          </button>
        </div>
        {!account && (
          <Link
            className="mt-6 inline-block underline"
            href={"/login?template=" + id}
          >
            Sign in to create a cloud project
          </Link>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <section
        aria-label="Interactive preview"
        className="design w-full max-w-md mx-auto"
      >
        <Invitation key={play} template={template} animate />
      </section>
    </div>
  );
}

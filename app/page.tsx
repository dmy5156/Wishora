"use client";

import { useRef, useState } from "react";

const templates = ["Blush Garden", "Evergreen", "Amalfi Coast"];
const sample = {
  first: "Olivia",
  second: "James",
  date: "2027-06-12",
  venue: "Villa Balbianello, Lake Como",
  message:
    "Together with our families, we invite you to celebrate our wedding.",
};
const fields = {
  first: "First partner’s name",
  second: "Second partner’s name",
  date: "Wedding date",
  venue: "Venue",
  message: "Invitation message",
} as const;

function Arrow() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden
    >
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  );
}

function Invitation({ index, data }: { index: number; data: typeof sample }) {
  return (
    <article className={"paper style" + index}>
      <div>
        <small>THE WEDDING OF</small>
        <h3>
          {data.first} <i>&amp;</i> {data.second}
        </h3>
        <p>{data.message}</p>
        <strong>
          {data.date &&
            new Date(data.date + "T12:00:00").toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
        </strong>
        <p>{data.venue}</p>
      </div>
    </article>
  );
}

export default function Home() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"edit" | "preview" | "help">("edit");
  const [selected, select] = useState(0);
  const [details, update] = useState(sample);
  const [play, replay] = useState(0);
  function open(view: typeof mode, index = 0) {
    select(index);
    setMode(view);
    replay((n) => n + 1);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  return (
    <>
      <header id="home">
        <div className="wrap flex items-center justify-between">
          <a className="brand flex items-center gap-2" href="#home">
            <svg
              width="38"
              height="36"
              viewBox="0 0 40 36"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
              fill="none"
              aria-hidden
            >
              <path d="M3 13 20 2l17 11v19H3zM3 13l17 12 17-12M3 32l12-10m22 10L25 22" />
              <path
                d="M20 20c-14-9-3-13 0-8 3-5 14-1 0 8"
                fill="currentColor"
              />
            </svg>
            Wishora
          </a>
          <nav className="hidden md:flex gap-10">
            <a href="#home">Home</a>
            <a href="#templates">Templates</a>
            <button onClick={() => open("help")}>How it works</button>
          </nav>
          <button className="primary" onClick={() => open("edit")}>
            Create invitation <Arrow />
          </button>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap">
            <div className="eyebrow flex items-center gap-4">
              Digital wedding invitations
            </div>
            <h1>
              Wedding invitations,
              <br />
              <em>beautifully yours.</em>
            </h1>
            <p>
              Choose a design, add your details, and bring your love story to
              life with an animated invitation.
            </p>
            <div className="flex items-center gap-7 actions">
              <a className="primary" href="#templates">
                Browse templates <Arrow />
              </a>
              <button
                className="flex items-center gap-2"
                onClick={() => open("preview")}
              >
                <span className="play">
                  <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden>
                    <path d="M1 1v12l10-6Z" fill="currentColor" />
                  </svg>
                </span>{" "}
                View demo
              </button>
            </div>
          </div>
        </section>
        <section id="templates" className="wrap text-center">
          <div className="ornament">♡</div>
          <h2>Choose your template</h2>
          <div className="grid md:grid-cols-3 gap-8 mt-8">
            {templates.map((title, index) => (
              <div key={title} className="design relative">
                <Invitation index={index} data={sample} />
                <div className="flex justify-between items-center mt-4">
                  <h3>{title}</h3>
                  <button
                    aria-label={"Customize " + title}
                    onClick={() => open("edit", index)}
                    className="flex gap-2 items-center after:absolute after:inset-0"
                  >
                    Customize <Arrow />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
      <dialog
        ref={dialog}
        aria-label={mode === "help" ? "How it works" : templates[selected]}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="panel">
          <button
            className="close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
          {mode === "help" ? (
            <div className="max-w-sm">
              <h2>How it works</h2>
              <p className="my-6">
                Pick a template and enter your wedding details. Watch the
                invitation update as you type, then select Preview to see the
                animation. Your edits last until you refresh this page.
              </p>
              <a
                href="#templates"
                className="primary"
                onClick={() => dialog.current?.close()}
              >
                Browse templates <Arrow />
              </a>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row gap-8 items-center">
              {mode === "edit" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    open("preview", selected);
                  }}
                >
                  <h2>{templates[selected]}</h2>
                  {(Object.keys(fields) as (keyof typeof fields)[]).map(
                    (key) => {
                      const props = {
                        value: details[key],
                        onChange: (
                          e: React.ChangeEvent<
                            HTMLInputElement | HTMLTextAreaElement
                          >,
                        ) => update({ ...details, [key]: e.target.value }),
                      };
                      return (
                        <label key={key}>
                          {fields[key]}
                          {key === "message" ? (
                            <textarea rows={3} maxLength={200} {...props} />
                          ) : (
                            <input
                              type={key === "date" ? "date" : "text"}
                              maxLength={key === "venue" ? 90 : 32}
                              {...props}
                            />
                          )}
                        </label>
                      );
                    },
                  )}
                  <button className="primary mt-5">
                    Preview <Arrow />
                  </button>
                </form>
              )}
              <div className="preview text-center">
                <div
                  className={mode === "preview" ? "animated" : ""}
                  key={play}
                >
                  <Invitation data={details} index={selected} />
                </div>
                {mode === "preview" ? (
                  <div className="mt-5 flex justify-center gap-6 items-center">
                    <button onClick={() => replay((n) => n + 1)}>Replay</button>
                    <button
                      className="primary"
                      onClick={() => open("edit", selected)}
                    >
                      Customize <Arrow />
                    </button>
                  </div>
                ) : (
                  <p className="mt-3">Live preview</p>
                )}
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

"use client";
import { lazy, Suspense, useRef, useState } from "react";
import { whatsAppUrl } from "../../lib/publications/sharing";
import styles from "./publish.module.css";

const InvitationQR = lazy(() => import("./InvitationQR"));

export function Share({ url }: { url: string }) {
  const [message, setMessage] = useState(
    "You’re invited! Open your invitation for the celebration details.",
  );
  const [feedback, setFeedback] = useState("");
  const [qr, setQr] = useState(false);
  const link = useRef<HTMLInputElement>(null);
  const native = typeof navigator.share === "function";
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback("Link copied.");
    } catch {
      link.current?.focus();
      link.current?.select();
      setFeedback("Link selected. Use your device’s Copy command.");
    }
  }
  async function share() {
    setFeedback("");
    try {
      await navigator.share({ title: "Invitation", text: message.trim(), url });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setFeedback("Sharing unavailable. Copy the link or use WhatsApp.");
    }
  }
  return (
    <section className={styles.share} aria-label="Share invitation">
      <h3>Share invitation</h3>
      <input
        ref={link}
        aria-label="Public invitation URL"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <div className={styles.actions}>
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open invitation ↗
        </a>
        <button onClick={copy}>Copy link</button>
      </div>
      <label>
        Sharing message
        <textarea
          rows={3}
          maxLength={500}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <small>Only used when sharing. The link is included automatically.</small>
      <div className={styles.actions}>
        <a
          href={whatsAppUrl(message, url)}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp ↗
        </a>
        {native && <button onClick={share}>Share via device</button>}
        <button aria-expanded={qr} onClick={() => setQr(!qr)}>
          {qr ? "Hide QR code" : "Show QR code"}
        </button>
      </div>
      <p role="status">{feedback}</p>
      {qr && (
        <Suspense fallback={<p role="status">Preparing QR code…</p>}>
          <InvitationQR url={url} />
        </Suspense>
      )}
    </section>
  );
}

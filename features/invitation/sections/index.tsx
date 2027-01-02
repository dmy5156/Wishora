import { MediaImage } from "../media/MediaImage";
import type { SectionProps } from "../types";

export function Envelope({ attrs, onOpen, data }: SectionProps) {
  return (
    <button {...attrs} type="button" className="envelope" onClick={onOpen}>
      <svg
        aria-hidden
        width="96"
        height="70"
        viewBox="0 0 96 70"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="2" y="5" width="92" height="60" rx="4" />
        <path d="M3 7L48 41L93 7M3 63L36 32M93 63L60 32" />
      </svg>
      {data.envelopeLabel ?? "Open invitation"}
    </button>
  );
}
export function Heading({ attrs, data }: SectionProps) {
  return data.heading ? <small {...attrs}>{data.heading}</small> : null;
}
function Couple({
  first,
  second,
}: Pick<SectionProps["data"], "first" | "second">) {
  return (
    <>
      {first}
      {first && second && (
        <>
          {" "}
          <i>&amp;</i>{" "}
        </>
      )}
      {second}
    </>
  );
}
export function Names({ attrs, data }: SectionProps) {
  return data.first || data.second ? (
    <h3 {...attrs}>
      <Couple {...data} />
    </h3>
  ) : null;
}
export function Hero({ attrs, data }: SectionProps) {
  return (
    <header {...attrs} className="couple">
      {data.heading && <small>{data.heading}</small>}
      <h3>
        <Couple {...data} />
      </h3>
    </header>
  );
}
export function Message({ attrs, data }: SectionProps) {
  return data.message ? <p {...attrs}>{data.message}</p> : null;
}
function dateLabel({ date, time, timeZone }: SectionProps["data"]) {
  const label = new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return time && timeZone ? label + " · " + time + " " + timeZone : label;
}
export function EventDate({ attrs, data }: SectionProps) {
  return data.date ? <strong {...attrs}>{dateLabel(data)}</strong> : null;
}
export function Venue({ attrs, data }: SectionProps) {
  return data.venue ? (
    <p className="venue" {...attrs}>
      {data.venue}
      {data.address && <span className="address">{data.address}</span>}
    </p>
  ) : null;
}
export function EventDetails({ attrs, data }: SectionProps) {
  if (!data.date && !data.venue) return null;
  return (
    <section {...attrs} aria-label="Event details">
      {data.date && <strong>{dateLabel(data)}</strong>}
      {data.venue && (
        <p className="venue">
          {data.venue}
          {data.address && <span className="address">{data.address}</span>}
        </p>
      )}
    </section>
  );
}
export function Gallery({ attrs, data }: SectionProps) {
  if (!data.photos?.length) return null;
  return (
    <ul
      {...attrs}
      aria-label="Photo gallery"
      className="photos"
      style={{
        ...attrs.style,
        gridTemplateColumns:
          "repeat(" + (data.columns ?? 2) + ",minmax(0,1fr))",
      }}
    >
      {data.photos.map(({ src, alt }, i) => (
        <li key={i}>
          <MediaImage src={src} alt={alt} />
        </li>
      ))}
    </ul>
  );
}
export function Timeline({ attrs, data }: SectionProps) {
  if (!data.story?.length) return null;
  return (
    <ol
      {...attrs}
      aria-label={data.second ? "Our love story" : "Timeline"}
      className="story"
    >
      {data.story.map(({ label, description }, i) => (
        <li key={i}>
          <b>{label}</b>
          <p>{description}</p>
        </li>
      ))}
    </ol>
  );
}
export function Closing({ attrs, data }: SectionProps) {
  return data.closing ? <p {...attrs}>{data.closing}</p> : null;
}

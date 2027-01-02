"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div role="alert">
      <p>We couldn’t load the template collection.</p>
      <button className="primary mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  );
}

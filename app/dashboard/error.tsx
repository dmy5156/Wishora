"use client";
export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="dash-alert">
      Your dashboard could not load. <button onClick={reset}>Try again</button>
    </div>
  );
}

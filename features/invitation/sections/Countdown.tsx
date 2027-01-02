import { occasions } from "../schemas/occasions";
import { eventTarget } from "../engine/eventTime";
import { useEffect, useState, useMemo } from "react";
import type { SectionProps } from "../types";

export function remaining(target: number, now: number) {
  const seconds = Math.max(0, Math.ceil((target - now) / 1000));
  return (
    Math.floor(seconds / 86400) +
    "d " +
    Math.floor((seconds / 3600) % 24) +
    "h " +
    Math.floor((seconds / 60) % 60) +
    "m " +
    (seconds % 60) +
    "s"
  );
}

export function Countdown({ attrs, data, occasion = "wedding" }: SectionProps) {
  const { date, time, timeZone } = data;
  const target = useMemo(
    () => eventTarget({ date, time, timeZone }),
    [date, time, timeZone],
  );
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (target === null) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= target) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [target]);
  if (target === null) return null;
  return (
    <p
      {...attrs}
      role={attrs.role ?? "timer"}
      aria-label={occasions[occasion] + " countdown"}
    >
      {now === null
        ? "…"
        : data.showSeconds === false
          ? remaining(target, now).split(" ").slice(0, 3).join(" ")
          : remaining(target, now)}
    </p>
  );
}

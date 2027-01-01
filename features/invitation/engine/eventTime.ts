import { Temporal } from "@js-temporal/polyfill";

type Schedule = { date: string; time?: string; timeZone?: string };

// Return null for incomplete edits or local times without a unique instant.
export function eventTarget({ date, time, timeZone }: Schedule): number | null {
  if (!date) return null;
  if (time === undefined && timeZone === undefined) {
    const midnight = Date.parse(date + "T00:00:00Z");
    return Number.isFinite(midnight) ? midnight : null;
  }
  if (!time || !timeZone || !/^[A-Za-z][A-Za-z0-9_+./-]*$/.test(timeZone))
    return null;
  try {
    return Temporal.PlainDateTime.from(date + "T" + time).toZonedDateTime(
      timeZone,
      { disambiguation: "reject" },
    ).epochMilliseconds;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

import { test, expect } from "@playwright/test";
import { eventTarget } from "../features/invitation/engine/eventTime";
import { templateSchema } from "../features/invitation/schemas/template";
import { registry } from "../features/invitation/templates/registry";

const base = registry.get("blush-garden");
const date = "2027-06-12";
const timed = { date, time: "18:30", timeZone: "Europe/Rome" };

test("guest timezone does not change the event instant or legacy UTC midnight", () => {
  const original = process.env.TZ;
  try {
    for (const zone of ["Pacific/Honolulu", "Asia/Tokyo", "Europe/London"]) {
      process.env.TZ = zone;
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
      expect(eventTarget({ date })).toBe(Date.parse("2027-06-12T00:00Z"));
      expect(eventTarget(timed)).toBe(Date.parse("2027-06-12T16:30Z"));
      expect(eventTarget({ ...timed, date: "2027-01-12" })).toBe(
        Date.parse("2027-01-12T17:30Z"),
      );
      expect(
        eventTarget({ ...timed, time: "01:15", timeZone: "Asia/Kathmandu" }),
      ).toBe(Date.parse("2027-06-11T19:30Z"));
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test("schedule validation requires a unique instant and a named timezone", () => {
  const parse = (schedule: Partial<typeof timed>) =>
    templateSchema.safeParse({
      ...base,
      content: { ...base.content, ...schedule },
    });
  expect(parse(timed).success).toBe(true);
  expect(parse({ date }).success).toBe(true);
  for (const invalid of [
    { time: "13:30" },
    { timeZone: "UTC" },
    { ...timed, time: "24:00" },
    { ...timed, timeZone: "+02:00" },
    { ...timed, timeZone: "Europe/Unknown" },
    { ...timed, date: "2027-03-28", time: "02:30" },
    { ...timed, date: "2027-10-31", time: "02:30" },
  ]) {
    expect(parse(invalid).success, JSON.stringify(invalid)).toBe(false);
  }
});

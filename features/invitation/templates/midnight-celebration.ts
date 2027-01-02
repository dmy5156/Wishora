export default {
  schemaVersion: 1,
  metadata: { id: "midnight-celebration", title: "Midnight Celebration" },
  occasion: "birthday",
  content: {
    heading: "BIRTHDAY AFTER DARK",
    first: "Jules",
    date: "2027-08-21",
    venue: "Orion Rooftop, Brooklyn",
    message:
      "A midnight toast, a little glitter and dancing until the last song.",
  },
  theme: {
    colors: { ink: "#f6e7ff" },
    typography: { body: "sans", heading: "mono" },
    layout: "poster",
    venueWidth: 100,
  },
  media: {
    background: "/midnight-celebration.svg",
    positionX: 50,
    widthPercent: 100,
  },
  sections: [
    {
      kind: "heading",
      id: "heading",
      delayMs: 150,
      motion: { enabled: true, preset: "rise", durationMs: 639 },
    },
    {
      kind: "names",
      id: "names",
      delayMs: 287,
      motion: { enabled: true, preset: "rise", durationMs: 639 },
      style: { accent: "#7ff1e3", ink: "#85f4df" },
    },
    {
      kind: "date",
      id: "date",
      delayMs: 424,
      motion: { enabled: true, preset: "fade", durationMs: 639 },
      variant: "framed",
    },
    {
      kind: "message",
      id: "message",
      delayMs: 561,
      motion: { enabled: true, preset: "fade", durationMs: 639 },
    },
    {
      kind: "venue",
      id: "venue",
      delayMs: 698,
      motion: { enabled: true, preset: "fade", durationMs: 639 },
    },
  ],
  animation: { effect: "reveal", durationMs: 792 },
} as const;

export default {
  schemaVersion: 1,
  metadata: { id: "little-miracle", title: "Little Miracle" },
  occasion: "baby-shower",
  content: {
    heading: "A BABY SHOWER FOR",
    first: "Ella",
    date: "2027-03-14",
    venue: "The Sunroom, Brighton",
    message:
      "Join us for tea and tiny treats as we welcome a little one on the way.",
  },
  theme: {
    colors: { ink: "#304963" },
    typography: { body: "serif", heading: "sans" },
    layout: "sky",
    venueWidth: 100,
  },
  media: {
    background: "/little-miracle.svg",
    positionX: 50,
    widthPercent: 100,
  },
  sections: [
    {
      kind: "heading",
      id: "heading",
      delayMs: 150,
      motion: { enabled: true, preset: "zoom", durationMs: 798 },
    },
    {
      kind: "names",
      id: "names",
      delayMs: 314,
      motion: { enabled: true, preset: "zoom", durationMs: 798 },
    },
    {
      kind: "message",
      id: "message",
      delayMs: 478,
      motion: { enabled: true, preset: "fade", durationMs: 798 },
    },
    {
      kind: "date",
      id: "date",
      delayMs: 642,
      motion: { enabled: true, preset: "fade", durationMs: 798 },
    },
    {
      kind: "venue",
      id: "venue",
      delayMs: 806,
      motion: { enabled: true, preset: "fade", durationMs: 798 },
    },
  ],
  animation: { effect: "reveal", durationMs: 954 },
} as const;

export default {
  schemaVersion: 1,
  metadata: { id: "forever-us", title: "Forever Us" },
  occasion: "anniversary",
  content: {
    heading: "TWENTY YEARS TOGETHER",
    first: "Elena",
    date: "2027-09-12",
    venue: "Olive Grove, Sonoma",
    message:
      "We’re returning to the place we said yes. Share a long lunch with us among the trees.",
    second: "Noah",
  },
  theme: {
    colors: { ink: "#254f42" },
    typography: { body: "serif", heading: "sans" },
    layout: "oval",
    venueWidth: 100,
  },
  media: { background: "/forever-us.svg", positionX: 50, widthPercent: 100 },
  sections: [
    {
      kind: "heading",
      id: "heading",
      delayMs: 150,
      motion: { enabled: true, preset: "fade", durationMs: 692 },
    },
    {
      kind: "names",
      id: "names",
      delayMs: 296,
      motion: { enabled: true, preset: "fade", durationMs: 692 },
      variant: "script",
    },
    {
      kind: "message",
      id: "message",
      delayMs: 442,
      motion: { enabled: true, preset: "fade", durationMs: 692 },
    },
    {
      kind: "date",
      id: "date",
      delayMs: 588,
      motion: { enabled: true, preset: "fade", durationMs: 692 },
    },
    {
      kind: "venue",
      id: "venue",
      delayMs: 734,
      motion: { enabled: true, preset: "fade", durationMs: 692 },
    },
  ],
  animation: { effect: "reveal", durationMs: 846 },
} as const;

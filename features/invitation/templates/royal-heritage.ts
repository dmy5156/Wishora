export default {
  schemaVersion: 1,
  metadata: { id: "royal-heritage", title: "Royal Heritage" },
  occasion: "wedding",
  content: {
    heading: "THE WEDDING OF",
    first: "Aarohi",
    date: "2027-12-04",
    venue: "City Palace, Udaipur",
    message:
      "With the blessings of our families, join us for the baraat and wedding ceremony.",
    second: "Kabir",
  },
  theme: {
    colors: { ink: "#ffe4a2" },
    typography: { body: "serif", heading: "book" },
    layout: "arch",
    venueWidth: 100,
  },
  media: {
    background: "/royal-heritage.svg",
    positionX: 50,
    widthPercent: 100,
  },
  sections: [
    {
      kind: "heading",
      id: "heading",
      delayMs: 150,
      motion: { enabled: true, preset: "rise", durationMs: 480 },
    },
    {
      kind: "names",
      id: "names",
      delayMs: 260,
      motion: { enabled: true, preset: "rise", durationMs: 480 },
      style: { accent: "#ffb98a", ink: "#ffe098" },
    },
    {
      kind: "message",
      id: "message",
      delayMs: 370,
      motion: { enabled: true, preset: "fade", durationMs: 480 },
    },
    {
      kind: "date",
      id: "date",
      delayMs: 480,
      motion: { enabled: true, preset: "fade", durationMs: 480 },
    },
    {
      kind: "venue",
      id: "venue",
      delayMs: 590,
      motion: { enabled: true, preset: "fade", durationMs: 480 },
    },
  ],
  animation: { effect: "reveal", durationMs: 630 },
} as const;

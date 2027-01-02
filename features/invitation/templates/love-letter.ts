export default {
  schemaVersion: 1,
  metadata: { id: "love-letter", title: "Love Letter" },
  occasion: "valentine",
  content: {
    heading: "MY VALENTINE",
    first: "Rose",
    date: "2027-02-14",
    venue: "Café Lune, Paris",
    message:
      "Meet me at our window table for dinner, a little jazz and dessert for two.",
    second: "Alex",
  },
  theme: {
    colors: { ink: "#882335" },
    typography: { body: "book", heading: "mono" },
    layout: "letter",
    venueWidth: 100,
  },
  media: { background: "/love-letter.svg", positionX: 50, widthPercent: 100 },
  sections: [
    {
      kind: "heading",
      id: "heading",
      delayMs: 150,
      motion: { enabled: true, preset: "fade", durationMs: 745 },
    },
    {
      kind: "names",
      id: "names",
      delayMs: 305,
      motion: { enabled: true, preset: "fade", durationMs: 745 },
      variant: "script",
    },
    {
      kind: "message",
      id: "message",
      delayMs: 460,
      motion: { enabled: true, preset: "fade", durationMs: 745 },
    },
    {
      kind: "venue",
      id: "venue",
      delayMs: 615,
      motion: { enabled: true, preset: "fade", durationMs: 745 },
    },
    {
      kind: "date",
      id: "date",
      delayMs: 770,
      motion: { enabled: true, preset: "fade", durationMs: 745 },
    },
  ],
  animation: { effect: "reveal", durationMs: 900 },
} as const;

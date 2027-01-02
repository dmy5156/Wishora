export default {
  schemaVersion: 1,
  metadata: { id: "birthday-bloom", title: "Birthday Bloom" },
  occasion: "birthday",
  content: {
    heading: "A BIRTHDAY PICNIC FOR",
    first: "Zoe",
    date: "2027-04-18",
    venue: "Maple Park, West Lawn",
    message:
      "Bring a blanket for an afternoon of cupcakes, wildflowers and lawn games.",
  },
  theme: {
    colors: { ink: "#822d43" },
    typography: { body: "sans", heading: "serif" },
    layout: "petal",
    venueWidth: 100,
  },
  media: {
    background: "/birthday-bloom.svg",
    positionX: 50,
    widthPercent: 100,
  },
  sections: [
    {
      kind: "heading",
      id: "heading",
      delayMs: 150,
      motion: { enabled: true, preset: "zoom", durationMs: 586 },
    },
    {
      kind: "names",
      id: "names",
      delayMs: 278,
      motion: { enabled: true, preset: "zoom", durationMs: 586 },
    },
    {
      kind: "message",
      id: "message",
      delayMs: 406,
      motion: { enabled: true, preset: "fade", durationMs: 586 },
    },
    {
      kind: "date",
      id: "date",
      delayMs: 534,
      motion: { enabled: true, preset: "fade", durationMs: 586 },
    },
    {
      kind: "venue",
      id: "venue",
      delayMs: 662,
      motion: { enabled: true, preset: "fade", durationMs: 586 },
    },
  ],
  animation: { effect: "reveal", durationMs: 738 },
} as const;

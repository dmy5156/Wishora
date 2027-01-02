export default {
  schemaVersion: 1,
  metadata: { id: "golden-vows", title: "Golden Vows" },
  occasion: "engagement",
  content: {
    heading: "WE’RE ENGAGED",
    first: "Maya",
    date: "2027-05-22",
    venue: "The Glasshouse, Bath",
    message:
      "Join us for champagne in the garden and a toast to our next chapter.",
    second: "Leo",
  },
  theme: {
    colors: { ink: "#65401d" },
    typography: { body: "book", heading: "sans" },
    layout: "center",
    venueWidth: 100,
  },
  media: { background: "/golden-vows.svg", positionX: 50, widthPercent: 100 },
  sections: [
    {
      kind: "heading",
      id: "heading",
      delayMs: 150,
      motion: { enabled: true, preset: "fade", durationMs: 533 },
    },
    {
      kind: "names",
      id: "names",
      delayMs: 269,
      motion: { enabled: true, preset: "fade", durationMs: 533 },
      variant: "script",
    },
    {
      kind: "date",
      id: "date",
      delayMs: 388,
      motion: { enabled: true, preset: "fade", durationMs: 533 },
    },
    {
      kind: "venue",
      id: "venue",
      delayMs: 507,
      motion: { enabled: true, preset: "fade", durationMs: 533 },
    },
    {
      kind: "message",
      id: "message",
      delayMs: 626,
      motion: { enabled: true, preset: "fade", durationMs: 533 },
    },
  ],
  animation: { effect: "reveal", durationMs: 684 },
} as const;

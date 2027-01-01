export default {
  schemaVersion: 1,
  metadata: {
    id: "amalfi-coast",
    title: "Amalfi Coast",
  },
  occasion: "wedding",
  content: {
    heading: "THE WEDDING OF",
    first: "Olivia",
    second: "James",
    date: "2027-06-12",
    venue: "Villa Balbianello, Lake Como",
    message:
      "Together with our families, we invite you to celebrate our wedding.",
  },
  theme: {
    colors: {
      ink: "#193853",
    },
    typography: {
      body: "serif",
      heading: "sans",
    },
    layout: "top",
    venueWidth: 100,
  },
  media: {
    background: "/stationery.webp",
    positionX: 100,
    widthPercent: 304,
  },
  sections: [
    {
      kind: "heading",
      delayMs: 400,
      id: "heading",
    },
    {
      kind: "names",
      delayMs: 700,
      id: "names",
    },
    {
      kind: "message",
      delayMs: 1000,
      id: "message",
    },
    {
      kind: "date",
      delayMs: 1300,
      id: "date",
    },
    {
      kind: "venue",
      delayMs: 1000,
      id: "venue",
    },
    {
      kind: "closing",
      id: "farewell",
      visible: false,
      variant: "classic",
    },
  ],
  animation: {
    effect: "reveal",
    durationMs: 850,
  },
} as const;

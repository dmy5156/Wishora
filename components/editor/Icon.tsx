const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  play: "M6 4v16l13-8z",
  desktop: "M2 4h20v13H2zM8 21h8m-4-4v4",
  mobile: "M6 2h12v20H6zM11 19h2",
  heading: "M4 8V5h16v3M12 5v14M8 19h8",
  names: "M12 21 3 12C-2 4 8 0 12 7c4-7 14-3 9 5z",
  message: "M4 6h16M4 10h16M4 14h16M4 18h10",
  date: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m-7 3h2",
  venue:
    "M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  closing: "M2 5h20v14H2zM2 5l10 8 10-8",
  eye: "M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hidden: "M3 3l18 18M5 6q-2 2-3 6 6 9 14 6M10 5q7-1 12 7l-2 3",
  up: "M12 20V4m-7 7 7-7 7 7",
  down: "M12 4v16m-7-7 7 7 7-7",
  check: "M4 12l5 5L20 6",
  close: "M5 5l14 14M19 5 5 19",
  layers: "M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  settings: "M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z",
  edit: "M4 16 16 4l4 4-12 12H4zM14 6l4 4",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name }: { name: SymbolName }) {
  return (
    <svg
      aria-hidden
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

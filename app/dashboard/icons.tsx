const paths = {
  list: "M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  mail: "M2 5h20v14H2zM2 5l10 8 10-8M2 19l7-8m13 8-7-8",
  file: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4",
  pen: "M4 16 17 3a2 2 0 0 1 3 3L7 19l-5 2zM15 5l4 4",
  arrow: "M5 19 19 5M7 5h12v12",
  down: "m6 9 6 6 6-6",
  plus: "M12 4v16M4 12h16",
  user: "M8 8a4 4 0 1 1 8 0 4 4 0 1 1-8 0M4 21a8 8 0 0 1 16 0",
  cloud: "M6 19a5 5 0 0 1-.5-10A7 7 0 0 1 19 11a4 4 0 0 1-1 8Z",
};
export function DashIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function bytes(size: number) {
  const i =
    size === 0 ? 0 : Math.min(4, Math.floor(Math.log(size) / Math.log(1024)));
  return (
    new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(
      size / 1024 ** i,
    ) +
    " " +
    ["B", "KiB", "MiB", "GiB", "TiB"][i]
  );
}

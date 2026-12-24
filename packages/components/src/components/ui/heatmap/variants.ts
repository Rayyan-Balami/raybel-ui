/** Cell size. */
export type HeatmapSize = "sm" | "default" | "lg";

// The grid has no gap of its own. A column is one cell plus one gap wide, and each cell keeps half a
// gap on every side as a margin in percent, so cells and gaps shrink together on a narrow screen.
// Sizes are in rem, so they scale with the text size.
/** Track, gap and inset for the grid, by size. */
export const heatmapSizeClass: Record<HeatmapSize, string> = {
  sm: "[--heatmap-track:0.75rem] [--heatmap-gap:2px] [--heatmap-inset:8.3333%]",
  default:
    "[--heatmap-track:0.9375rem] [--heatmap-gap:3px] [--heatmap-inset:10%]",
  lg: "[--heatmap-track:1.25rem] [--heatmap-gap:4px] [--heatmap-inset:10%]",
};
/** Cell size and gap for the legend, matching the grid. */
export const heatmapLegendSizeClass: Record<HeatmapSize, string> = {
  sm: "gap-0.5 [--heatmap-cell:0.625rem]",
  default: "gap-[3px] [--heatmap-cell:0.75rem]",
  lg: "gap-1 [--heatmap-cell:1rem]",
};

/**
 * A cell. It mixes the empty colour towards the hot one by --heat. Only colour, border and
 * opacity change over time, so a hovered cell does not move its neighbours.
 */
export const heatmapCellClass =
  "m-(--heatmap-inset) block aspect-square rounded-[3px] corner-round border bg-[color-mix(in_oklab,var(--heatmap)_var(--heat),var(--heatmap-empty))] transition-[background-color,border-color,opacity] duration-(--duration-ui) ease-[var(--ease-in)] motion-reduce:transition-none data-dim:opacity-30 data-match:border-border-strong data-active:outline-1 data-active:outline-offset-1 data-active:outline-foreground";

/** The hover readout: the same dark hint as a tooltip. */
export const heatmapReadoutClass =
  "z-50 block w-max max-w-64 rounded-md bg-foreground px-2.5 py-1.5 text-xs leading-snug font-normal text-background";

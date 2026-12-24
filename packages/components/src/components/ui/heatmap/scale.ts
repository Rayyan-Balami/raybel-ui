/** A cell with its own hover text, such as "12 deploys on 3 March". */
type HeatmapCell = {
  value: number | null;
  label?: string;
};
/** One cell: a number, a cell with its own hover text, or null for a gap. */
export type HeatmapValue = number | null | HeatmapCell;

/** Which step a value falls in: 0 for nothing, 1 to `levels` for the rest. */
export function heatmapLevel(value: number, max: number, levels: number) {
  if (!(value > 0) || !(max > 0)) return 0;
  return Math.min(levels, Math.max(1, Math.ceil((value / max) * levels)));
}

/** How far a step is mixed towards the hot colour. Step 1 starts at 28%, so it stands apart from empty. */
export function heatmapHeat(level: number, levels: number) {
  if (level <= 0) return "0%";
  if (levels <= 1) return "100%";
  return `${Math.round(28 + (72 * (level - 1)) / (levels - 1))}%`;
}

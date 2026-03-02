/**
 * Deterministic color palette for multi-well charts.
 * Each well gets a distinct color based on its position in the canvas array.
 */

export const WELL_COLORS = [
  "hsl(210, 85%, 55%)",  // blue
  "hsl(25, 90%, 52%)",   // orange
  "hsl(150, 65%, 42%)",  // emerald
  "hsl(0, 72%, 52%)",    // red
  "hsl(270, 60%, 58%)",  // purple
  "hsl(185, 70%, 42%)",  // teal
  "hsl(45, 85%, 50%)",   // amber
  "hsl(330, 65%, 55%)",  // pink
  "hsl(100, 55%, 42%)",  // lime
  "hsl(15, 80%, 55%)",   // coral
] as const;

export function getWellColor(index: number): string {
  return WELL_COLORS[index % WELL_COLORS.length];
}

/**
 * Returns a semi-transparent version of the well color for fills/backgrounds.
 */
export function getWellColorAlpha(index: number, alpha = 0.15): string {
  const color = WELL_COLORS[index % WELL_COLORS.length];
  return color.replace("hsl(", "hsla(").replace(")", `, ${alpha})`);
}

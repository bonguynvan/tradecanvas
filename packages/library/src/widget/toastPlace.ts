/** Room between a toast and what it stands over: the time axis, the bar of a bracket being placed (px). */
export const TOAST_AXIS_GAP = 12;
export const TOAST_BAR_GAP = 8;

/**
 * How far above the widget's foot a toast stands (px): over the plot, clear of the time axis, and
 * over the bar of a bracket being placed while one shows (`barTop`, null with none). At the axis's
 * height the two were in one place, the bar on top: an order refused was said behind it.
 */
export function toastBottom(rootBottom: number, chartBottom: number, axisHeight: number, barTop: number | null): number {
  const overAxis = rootBottom - chartBottom + axisHeight + TOAST_AXIS_GAP;
  const overBar = barTop === null ? 0 : rootBottom - barTop + TOAST_BAR_GAP;
  return Math.round(Math.max(overAxis, overBar));
}

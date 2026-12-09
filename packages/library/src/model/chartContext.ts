import type { DataSeries, IndicatorChartColors, IndicatorVisibleRange, Theme } from '@tradecanvas/commons';

/**
 * How long the view stays still before the indicators that read the bars in
 * view are told of them: a pan or a zoom runs them again once, when it ends.
 */
export const VISIBLE_RANGE_SETTLE_MS = 200;

/**
 * The longest the indicators wait for a view that keeps moving, a live
 * chart following its newest bars: they are told of the bars in view at
 * least this often.
 */
export const VISIBLE_RANGE_MAX_WAIT_MS = 1000;

/** A range of bars in view as one text, to tell one from another: `'none'` when not known. */
export function rangeKey(range: IndicatorVisibleRange | null): string {
  return range ? `${range.from}|${range.to}` : 'none';
}

/** The colours the indicators are told the chart is drawn in: its theme's background and text. */
export function chartColorsOf(theme: Theme): IndicatorChartColors {
  return { background: theme.background, foreground: theme.text };
}

/** What of the view says which bars are on screen. */
export interface ViewPlace {
  offset: number;
  barWidth: number;
  barSpacing: number;
  chartRect: { width: number };
}

/**
 * The times of the first and last bars on screen, of `data`, the series
 * drawn: those whose middles are inside the plot (the view keeps a bar more
 * each side to draw). Null without data.
 */
export function visibleTimesOf(view: ViewPlace, data: DataSeries): IndicatorVisibleRange | null {
  if (data.length === 0) return null;
  const unit = view.barWidth + view.barSpacing;
  if (unit <= 0) return null;
  const first = Math.ceil((view.offset - view.barWidth / 2) / unit);
  const last = Math.floor((view.offset + view.chartRect.width - view.barWidth / 2) / unit);
  const at = (index: number) => data[Math.max(0, Math.min(data.length - 1, index))].time;
  return { from: at(first), to: at(Math.max(first, last)) };
}

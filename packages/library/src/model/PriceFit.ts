import { CHART_SPACING, DEFAULT_CHART_DENSITY, computePriceRange, type ChartSpacing, type DataSeries, type ViewportState } from '@tradecanvas/commons';

/** The margins a fit leaves: above and below the prices, and between the volume band and the lowest candle. */
export type FitSpacing = Pick<ChartSpacing, 'priceMargin' | 'volumeGap'>;

export interface PriceRange {
  min: number;
  max: number;
}

/** The part of the viewport a fit writes to. */
export interface FitTarget {
  isInvertScale(): boolean;
  setScaleMargins(margins: { top: number; bottom: number }): void;
  fitToPrices(min: number, max: number): void;
}

/** What else is on the price scale besides the bars, read at fit time. */
export interface FitSources {
  /** Overlay indicators (Bollinger, Ichimoku…) over the bars from `from` to `to`. */
  overlayRange(from: number, to: number): PriceRange | null;
  /** The compare lines on view, or null when none are drawn. */
  compareRange(data: DataSeries, vs: ViewportState): PriceRange | null;
  /** The volume band's share of the plot when volume is on view, else null. */
  volumeRatio(data: DataSeries, from: number, to: number): number | null;
  /** Room to leave under the lowest price, px, for what is written under the bars on view (a footprint's totals); none when left out. */
  footRoom?(data: DataSeries, vs: ViewportState): number;
}

/** The most of the plot left to what is written under the bars. */
const FOOT_SHARE_MOST = 1 / 3;

/**
 * When the main price scale is fitted to the bars, and what it is fitted to.
 * No DOM: the chart hands it the viewport and the other ranges on the scale.
 *
 * Auto-scale on fits every frame. Off, a new series (the first bars,
 * `setData`'s, a symbol or timeframe switch) is still fitted once, then held:
 * otherwise a chart would keep its empty 0 to 1, or the last symbol's prices.
 * Bars that come one by one into an empty chart are fitted until they fill it.
 */
export class PriceFit {
  private auto: boolean;
  /**
   * The `autoScale` asked for (the option, or `setAutoScale`), which a new
   * series goes back to. `auto` alone is also turned off by a drag of the
   * price axis or a vertical pan, which hold the range for this series only.
   */
  private preferred: boolean;
  /** A new series whose prices aren't on the axis yet. */
  private pending = true;
  /** The series began with no bars, so they come one by one: see `settle`. */
  private arriving = true;
  private spacing: FitSpacing = CHART_SPACING[DEFAULT_CHART_DENSITY];
  /** Fitted to the bars alone: indicators and compare lines may run off it. */
  private priceOnly = false;

  constructor(autoScale: boolean) {
    this.auto = autoScale;
    this.preferred = autoScale;
  }

  /** What it holds of the series on the page, to put back with `restore` after a frame fitted for a picture. */
  snapshot(): { auto: boolean; pending: boolean; arriving: boolean } {
    return { auto: this.auto, pending: this.pending, arriving: this.arriving };
  }

  restore(kept: { auto: boolean; pending: boolean; arriving: boolean }): void {
    this.auto = kept.auto;
    this.pending = kept.pending;
    this.arriving = kept.arriving;
  }

  /** The margins the next fit leaves (the chart's density). */
  setSpacing(spacing: FitSpacing): void {
    this.spacing = spacing;
  }

  /** Whether a fit takes in the bars alone, or what is drawn over them too. */
  setPriceOnly(on: boolean): void {
    this.priceOnly = on;
  }

  isPriceOnly(): boolean {
    return this.priceOnly;
  }

  isAuto(): boolean {
    return this.auto;
  }

  /** Whether this frame fits the scale. */
  shouldFit(): boolean {
    return this.auto || this.pending;
  }

  /** The host's choice, kept by the series that come after. */
  setAuto(enabled: boolean, hasBars: boolean): void {
    this.auto = enabled;
    this.preferred = enabled;
    // Off once bars are coming in: held from what is on screen now, not after the next.
    if (!enabled && hasBars) this.arriving = false;
  }

  /** A drag of the price axis or a vertical pan: the range on screen is the user's, held from here. */
  hold(): void {
    this.auto = false;
    this.pending = false;
  }

  /** Auto-scale back on (a double-click of the price axis, a replay), the preference left as it is. */
  resume(): void {
    this.auto = true;
  }

  /** A new series replaced the bars: it goes back to the preference and is fitted once. */
  newSeries(empty: boolean): void {
    this.auto = this.preferred;
    this.pending = true;
    this.arriving = empty;
  }

  /**
   * After a frame was fitted: the new series' prices are on the axis once
   * some of its bars were on a plot with room for them, so auto-scale off
   * holds them from here. A chart with no size yet (a hidden tab or panel)
   * has none on view and fits them once it gets one.
   */
  settle(vs: ViewportState, shown: number): void {
    if (!this.pending || shown === 0 || vs.chartRect.width <= 0) return;
    const allOnView = vs.offset <= 0 && shown * (vs.barWidth + vs.barSpacing) - vs.offset <= vs.chartRect.width;
    if (!(this.arriving && allOnView)) this.pending = false;
  }

  /**
   * Fit the scale to the bars on view, and unless it is for the price only
   * the overlay indicators and the compare lines, in the density's margins above and below; with volume on view, the
   * band at the bottom is left to it, and a gap over it; and what is written
   * under the bars (`footRoom`) has room under the lowest of them.
   */
  fit(target: FitTarget, data: DataSeries, vs: ViewportState, sources: FitSources): void {
    if (data.length === 0) return;
    const from = Math.max(0, vs.visibleRange.from);
    const to = Math.min(vs.visibleRange.to, data.length - 1);
    const bars = computePriceRange(data, from, to, 0);
    const range = this.priceOnly ? bars : joinRanges(joinRanges(bars, sources.overlayRange(from, to)), sources.compareRange(data, vs))!;
    const ratio = sources.volumeRatio(data, from, to);
    const { priceMargin, volumeGap } = this.spacing;
    // What is written under the bars stands between the lowest of them and the volume's band.
    const band = (ratio === null ? priceMargin : ratio + volumeGap) + footShare(sources.footRoom?.(data, vs) ?? 0, vs.chartRect.height);
    // The band is at the screen's bottom: on an upside-down scale that is above the highest price.
    target.setScaleMargins(target.isInvertScale()
      ? { top: band, bottom: priceMargin }
      : { top: priceMargin, bottom: band });
    target.fitToPrices(range.min, range.max);
  }
}

/** The share of a plot `height` high that `room` px under the bars take; none for room or a height that is none. */
function footShare(room: number, height: number): number {
  if (!(room > 0) || !(height > 0)) return 0;
  return Math.min(FOOT_SHARE_MOST, room / height);
}

/** Whether any bar from `from` to `to` traded. */
export function hasVolume(data: DataSeries, from: number, to: number): boolean {
  for (let i = from; i <= to; i++) if (data[i].volume > 0) return true;
  return false;
}

/** Both ranges in one (either may be null). */
export function joinRanges(a: PriceRange | null, b: PriceRange | null): PriceRange | null {
  if (!a) return b;
  if (!b) return a;
  return { min: Math.min(a.min, b.min), max: Math.max(a.max, b.max) };
}

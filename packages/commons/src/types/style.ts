import type { LineStyle } from './chart.js';

/** The kind of value a style key takes. */
export type StyleValueKind = 'color' | 'lineStyle' | 'width' | 'boolean';

/**
 * Every key `chart.applyOverrides()` takes, and the kind of its value.
 *
 * - `series.<chartType>.*` style the main series while it is drawn as that
 *   type. A candle's wick takes its body's colour (`upColor`, `downColor`)
 *   unless `wickUpColor` / `wickDownColor` set one of its own. Up and down
 *   colours fall back to `series.candlestick.*`, line
 *   colours and widths to `series.line.*`, area fills to `series.area.*`,
 *   then to the theme.
 * - The rest style one part of the chart each, falling back to the theme's
 *   tokens: with no overrides the chart looks as its theme makes it.
 * - `legend.upColor` and `legend.downColor` colour what reads a bar's rise
 *   or fall: the legend's prices and change, the crosshair and pinned
 *   tooltips and the measure tool. Unset, they take the main series' up and
 *   down; set, the candles can be hidden (transparent) without them.
 * - `lastPrice.labelBackground` fills the last price's tag in one colour
 *   whichever way the newest bar went, and `lastPrice.labelTextColor` colours
 *   its text. Unset, the tag is the up or the down colour, as the chart type
 *   draws its newest bar (a candle from its open, a hollow candle from the
 *   close before; a line, with no such bars, from the close before), a shade
 *   deeper where white would not read on it, and its text white (dark on a
 *   very light colour). The line keeps `upColor` and `downColor`
 *   either way.
 * - `lastPrice.limitColors` draws the last price's line and tag in a day's
 *   limit's colour while the price is at that limit: the ceiling's at or
 *   over the ceiling, the floor's at or under the floor, the reference's at
 *   the reference price, over a look's own `lastPrice.labelBackground`.
 *   The tag is a shade deeper where its figure would not read. For a market
 *   that has a day's limits and a board that colours prices by them; off
 *   unless you set it. The legend and the crosshair keep the day's colours.
 * - `crosshair.labelChange` writes, under the price the crosshair names on
 *   the axis, how far that price is from the last one, in percent (none on a
 *   scale that is in percent already). The Graphite themes have it on.
 * - `axis.price.valueTagsOutlined` draws an indicator's value tags on the
 *   price axis (in the price pane and in the indicator panes) outlined:
 *   the chart's background (a pane's own where it has one), with an edge
 *   and its text in the line's colour, instead of filled with the line's
 *   colour. A line too close to the background to be read on it has its
 *   value written in a deeper shade of its colour. The bid's, the ask's,
 *   the high's and the low's tags, and an order's and a position's, are
 *   outlined with them.
 * - `grid.vertical.periodsOnly` rules the vertical grid where a period
 *   begins, not at the time axis's labels: at each day's first bar on an
 *   intraday chart, each month's on a chart of days, each year's on a chart
 *   of weeks or months, in the zone the axis shows. Where those would be
 *   closer than 40 px (a chart of days zoomed out to years) the next
 *   coarser period is ruled. No line is drawn where no such period begins
 *   on view. It needs the time axis: with that switched off the lines are
 *   as without the key.
 */
export const CHART_STYLE_KEYS = {
  'background.color': 'color',

  'panes.background': 'color',
  'panes.separatorColor': 'color',
  'panes.titleColor': 'color',

  'grid.horizontal.visible': 'boolean',
  'grid.horizontal.color': 'color',
  'grid.horizontal.style': 'lineStyle',
  'grid.horizontal.width': 'width',
  'grid.vertical.visible': 'boolean',
  'grid.vertical.color': 'color',
  'grid.vertical.style': 'lineStyle',
  'grid.vertical.width': 'width',
  'grid.vertical.periodsOnly': 'boolean',

  'crosshair.horizontal.visible': 'boolean',
  'crosshair.horizontal.color': 'color',
  'crosshair.horizontal.style': 'lineStyle',
  'crosshair.horizontal.width': 'width',
  'crosshair.vertical.visible': 'boolean',
  'crosshair.vertical.color': 'color',
  'crosshair.vertical.style': 'lineStyle',
  'crosshair.vertical.width': 'width',
  'crosshair.labelBackground': 'color',
  'crosshair.labelTextColor': 'color',
  'crosshair.labelChange': 'boolean',

  'axis.price.lineColor': 'color',
  'axis.price.textColor': 'color',
  'axis.price.valueTagsOutlined': 'boolean',
  'axis.time.lineColor': 'color',
  'axis.time.textColor': 'color',

  'legend.textColor': 'color',
  'legend.labelColor': 'color',
  'legend.upColor': 'color',
  'legend.downColor': 'color',

  'watermark.color': 'color',

  'lastPrice.visible': 'boolean',
  'lastPrice.upColor': 'color',
  'lastPrice.downColor': 'color',
  'lastPrice.style': 'lineStyle',
  'lastPrice.width': 'width',
  'lastPrice.labelBackground': 'color',
  'lastPrice.labelTextColor': 'color',
  'lastPrice.limitColors': 'boolean',

  'volume.upColor': 'color',
  'volume.downColor': 'color',

  'sessionBreaks.color': 'color',
  'sessionBreaks.style': 'lineStyle',
  'sessionBreaks.width': 'width',

  'highLow.color': 'color',

  'trading.buyColor': 'color',
  'trading.sellColor': 'color',
  'trading.profitColor': 'color',
  'trading.lossColor': 'color',
  'trading.entryColor': 'color',

  'markers.longColor': 'color',
  'markers.shortColor': 'color',
  'markers.neutralColor': 'color',

  'tradeZones.profitColor': 'color',
  'tradeZones.lossColor': 'color',
  'tradeZones.activeColor': 'color',

  'drawings.handleColor': 'color',

  'series.candlestick.upColor': 'color',
  'series.candlestick.downColor': 'color',
  'series.candlestick.wickUpColor': 'color',
  'series.candlestick.wickDownColor': 'color',
  'series.heikinAshi.upColor': 'color',
  'series.heikinAshi.downColor': 'color',
  'series.heikinAshi.wickUpColor': 'color',
  'series.heikinAshi.wickDownColor': 'color',
  'series.smoothedHeikinAshi.upColor': 'color',
  'series.smoothedHeikinAshi.downColor': 'color',
  'series.smoothedHeikinAshi.wickUpColor': 'color',
  'series.smoothedHeikinAshi.wickDownColor': 'color',
  'series.hollowCandle.upColor': 'color',
  'series.hollowCandle.downColor': 'color',
  'series.volumeCandles.upColor': 'color',
  'series.volumeCandles.downColor': 'color',
  'series.volumeCandles.wickUpColor': 'color',
  'series.volumeCandles.wickDownColor': 'color',
  'series.equivolume.upColor': 'color',
  'series.equivolume.downColor': 'color',
  'series.equivolume.wickUpColor': 'color',
  'series.equivolume.wickDownColor': 'color',
  'series.footprint.upColor': 'color',
  'series.footprint.downColor': 'color',
  'series.footprint.wickUpColor': 'color',
  'series.footprint.wickDownColor': 'color',
  'series.bar.upColor': 'color',
  'series.bar.downColor': 'color',
  'series.hiLo.upColor': 'color',
  'series.hiLo.downColor': 'color',
  'series.hlcBars.upColor': 'color',
  'series.hlcBars.downColor': 'color',
  'series.columns.upColor': 'color',
  'series.columns.downColor': 'color',
  'series.renko.upColor': 'color',
  'series.renko.downColor': 'color',
  'series.lineBreak.upColor': 'color',
  'series.lineBreak.downColor': 'color',
  'series.rangeBars.upColor': 'color',
  'series.rangeBars.downColor': 'color',
  'series.kagi.upColor': 'color',
  'series.kagi.downColor': 'color',
  'series.pointAndFigure.upColor': 'color',
  'series.pointAndFigure.downColor': 'color',
  'series.baseline.upColor': 'color',
  'series.baseline.downColor': 'color',
  'series.baseline.lineWidth': 'width',
  'series.line.color': 'color',
  'series.line.lineWidth': 'width',
  'series.stepLine.color': 'color',
  'series.stepLine.lineWidth': 'width',
  'series.lineWithMarkers.color': 'color',
  'series.lineWithMarkers.lineWidth': 'width',
  'series.spline.color': 'color',
  'series.spline.lineWidth': 'width',
  'series.dots.color': 'color',
  'series.area.lineColor': 'color',
  'series.area.lineWidth': 'width',
  'series.area.topColor': 'color',
  'series.area.bottomColor': 'color',
  'series.stepArea.lineColor': 'color',
  'series.stepArea.lineWidth': 'width',
  'series.stepArea.topColor': 'color',
  'series.stepArea.bottomColor': 'color',
  'series.hlcArea.lineColor': 'color',
  'series.hlcArea.lineWidth': 'width',
  'series.hlcArea.topColor': 'color',
  'series.hlcArea.bottomColor': 'color',
} as const satisfies Record<string, StyleValueKind>;

export type ChartStyleKey = keyof typeof CHART_STYLE_KEYS;

/** The value a key of `kind` takes. */
export type StyleValue<K extends StyleValueKind> = K extends 'color'
  ? string
  : K extends 'lineStyle'
    ? LineStyle
    : K extends 'width'
      ? number
      : boolean;

/** Style overrides, by key. */
export type ChartStyleOverrides = {
  [K in ChartStyleKey]?: StyleValue<(typeof CHART_STYLE_KEYS)[K]>;
};

/** A change to overrides: a value sets a key, `null` takes it away. */
export type ChartStyleOverridesPatch = {
  [K in ChartStyleKey]?: StyleValue<(typeof CHART_STYLE_KEYS)[K]> | null;
};

/**
 * Where an override goes. `'host'`: your app's, kept through theme changes
 * and never saved. `'user'`: what the person using the chart chose (the
 * widget's Settings write here), kept per theme and saved with `saveState`.
 */
export type StyleLayer = 'host' | 'user';

/** One indicator pane's own look, over the panes' (`chart.setPaneStyle`). */
export interface PaneStyle {
  background?: string;
  separator?: string;
}

/** A line's look, as resolved. */
export interface ResolvedLineLook {
  visible: boolean;
  color: string;
  style: LineStyle;
  width: number;
}

/**
 * The chart's finer looks, worked out from the theme and its overrides once
 * per change. Renderers read it from `theme.style`; a theme without one (a
 * plugin's own) draws as before.
 */
export interface ResolvedChartStyle {
  panes: { background: string; separator: string; title: string };
  /** `verticalAtPeriods`: the vertical lines only where a period begins. */
  grid: { horizontal: ResolvedLineLook; vertical: ResolvedLineLook; verticalAtPeriods: boolean };
  crosshair: {
    horizontal: ResolvedLineLook;
    vertical: ResolvedLineLook;
    labelBackground: string;
    labelText: string;
    /** The price on the axis has, under it, how far it is from the last price, in percent. */
    labelChange: boolean;
  };
  /** `valueTagsOutlined`: an indicator's value tags on the price axis drawn outlined, not filled. */
  axis: { price: { line: string; text: string; valueTagsOutlined: boolean }; time: { line: string; text: string } };
  /** `up` and `down`: a rise and a fall in the legend, the tooltips and the measure tool. */
  legend: { text: string; label: string; up: string; down: string };
  /** Null: the watermark's own colour, or the theme's. */
  watermark: { color: string | null };
  /**
   * `labelBackground` and `labelText`, null: the tag is the up or the down colour, its text the one that reads on it.
   * `limitColors`: at a day's limit or its reference price, the line and the tag are that limit's colour.
   */
  lastPrice: { visible: boolean; up: string; down: string; style: LineStyle; width: number; labelBackground: string | null; labelText: string | null; limitColors: boolean };
  /** Null: the session breaks' own settings, or the theme's. */
  sessionBreaks: { color: string | null; style: LineStyle | null; width: number | null };
  /** Null: the high and low lines' own colour. */
  highLow: { color: string | null };
  /** Orders (buy, sell) and positions (profit, loss, entry). Null: the trading config's colours. */
  trading: { buy: string | null; sell: string | null; profit: string | null; loss: string | null; entry: string | null };
  /** Signal markers. Null: their own style's colours. */
  markers: { long: string | null; short: string | null; neutral: string | null };
  /** Trade zones. Null: their own style's colours. */
  tradeZones: { profit: string | null; loss: string | null; active: string | null };
  /** A selected drawing's handles. Null: white. */
  drawings: { handle: string | null };
  /** The main series' line width, for the chart types drawn as a line. */
  series: { lineWidth: number };
}

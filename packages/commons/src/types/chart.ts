import type { Theme, ThemeName } from './theme.js';
import type { ChartStyleOverridesPatch } from './style.js';
import type { DrawingToolType } from './drawing.js';
import type { TimeFrame } from './ohlc.js';
import type { DepthOverlayConfig } from './trading.js';

export type ChartType =
  | 'candlestick' | 'line' | 'area' | 'bar'
  | 'heikinAshi' | 'hollowCandle' | 'baseline'
  | 'renko' | 'lineBreak' | 'kagi' | 'pointAndFigure'
  | 'rangeBars'
  | 'volumeCandles' | 'hlcArea' | 'stepLine' | 'lineWithMarkers'
  | 'equivolume' | 'hiLo'
  | 'columns' | 'hlcBars' | 'dots' | 'stepArea' | 'spline' | 'smoothedHeikinAshi'
  | 'footprint';

/**
 * Settings of the chart types that build bars of their own. What isn't set
 * is worked out from the data.
 */
export interface ChartTypeOptions {
  /**
   * Box size in price, or 'atr' (default): the average true range of the
   * last `atrPeriod` bars (14). A box with which the bars before the last
   * would make more than 100,000 bricks, or the last bar more than 100,000
   * on its own, is raised to 2, 5, 10… times itself, the first that makes
   * no more.
   */
  renko?: { boxSize?: number | 'atr'; atrPeriod?: number };
  /** How many bars the smoothed Heikin-Ashi averages each price over before it makes its candles: a whole number from 1 to 500 (10). */
  smoothedHeikinAshi?: { period?: number };
  /** How many lines a reversal has to break (3). A bar makes one line at most. */
  lineBreak?: { lines?: number };
  /**
   * The reversal: percent of the line's start (4), or an amount of price
   * with `reversalType` 'price'. A bar makes one line at most; on a series
   * of more than 100,000 bars, a reversal with which the bars before the
   * last would make more than 100,000 lines is raised as Renko's box is.
   */
  kagi?: { reversal?: number; reversalType?: 'percent' | 'price' };
  /**
   * Box size in price ('auto': a fiftieth of the range from the lowest low
   * to the highest high, the bar still forming left out, rounded to 1, 2 or
   * 5; a bar that closes past that high or low can change it, and every
   * column is built again on the new box) and boxes to reverse (3). Boxes a
   * few pixels high or less are drawn as solid columns; a chart with fewer
   * columns than the view holds is fitted to it. A bar makes one column at most; on a series of more than
   * 100,000 bars, a box with which the bars before the last would make more
   * than 100,000 columns is raised as Renko's is, and drawn that size.
   */
  pointAndFigure?: { boxSize?: number | 'auto'; reversal?: number };
  /**
   * Each bar's range in price ('auto': the mean true range of the last 100
   * closed bars, rounded to 1, 2 or 5 and to a whole number of the price
   * step, the largest those bars traded at). One under half the 15th
   * significant digit of the largest price closes no bar, however the prices
   * are written; a larger one with which the closed bars would make more than
   * 100,000 range bars, or the last bar more than 100,000 on its own, is
   * raised to 2, 5, 10… times itself, and every bar is built again on it. The
   * last bar drawn is the one still forming.
   */
  rangeBars?: { range?: number | 'auto' };
  /** How the footprint chart keeps and draws what traded at each price of a bar. */
  footprint?: FootprintOptions;
}

/** What a footprint cell shows: the two sides apart, their difference, or their sum. */
export type FootprintCells = 'bidAsk' | 'delta' | 'volume';

/** Settings of the footprint chart (`chartTypeOptions.footprint`). */
export interface FootprintOptions {
  /**
   * The height of a row in price ('auto', the default: about a
   * ten-thousandth of the last price, rounded to 1, 2 or 5). Trades are
   * kept in rows of this size; where they would be too thin to read, 2, 5,
   * 10… of them are drawn as one. Another size starts the footprint again.
   */
  rowSize?: number | 'auto';
  /**
   * What a cell shows. `'bidAsk'` (default): what the sellers took at the
   * bid on the left, what the buyers took at the ask on the right.
   * `'delta'`: bought less sold. `'volume'`: both together.
   */
  cells?: FootprintCells;
  /**
   * How many times one side has to outdo the other, a row apart, to be
   * marked (3): what was bought at a price against what was sold one row
   * below, and what was sold against what was bought one row above. 0
   * marks none.
   */
  imbalance?: number;
  /**
   * Whether the chart asks its feed for trades (`fetchTrades` and
   * `subscribeTrades`) while it shows a footprint (true). false for a host
   * that gives the rows itself, with `setFootprint` or `addTrades`.
   */
  collect?: boolean;
  /**
   * Whether what a bar's rows add up to is written under it (true): bought
   * less sold, in the colour of its sign, and both together under that.
   * They are written where a bar is wide enough for a number, and the price
   * scale leaves them room under the lowest bar.
   */
  totals?: boolean;
}

export type LineStyle = 'solid' | 'dashed' | 'dotted';

/**
 * How a bar fills its slot on the time axis. `'golden'`: the body is the
 * slot × φ⁻¹ (62%) at every zoom, the rest a gap, and the chart opens at
 * φ⁴ ≈ 6.85 px a slot. `'classic'`: a 2 px gap (narrower only when zoomed
 * out to fit a long series), and 10 px a slot to open.
 */
export type BarLayout = 'golden' | 'classic';

/**
 * How much room the chart leaves around its bars. `'comfortable'` (the
 * default): golden bars, 8 bars of room past the newest, φ⁻⁴·⁵ (11.5%) of the
 * height above the highest high and below the lowest low, and the legend 12 px
 * in from the plot's corner. `'compact'`, as before 2.0: classic bars, 5 bars
 * of room, φ⁻⁵ (9%) above and below, the legend 8 px in.
 */
export type ChartDensity = 'comfortable' | 'compact';

/** What a `ChartDensity` sets, each a step of φ or a number of its ladder. */
export interface ChartSpacing {
  barLayout: BarLayout;
  /** Empty slots past the newest bar when the chart rests at its end. */
  rightMargin: number;
  /** Room above the highest high and below the lowest low, a share of the scale's height. */
  priceMargin: number;
  /** Between the volume band and the lowest low, a share of the scale's height. */
  volumeGap: number;
  /** The legend's distance from the plot's side, px. */
  legendInset: number;
  /** The legend's distance from the plot's top, px. */
  legendTop: number;
  /** Between the legend's lines, px. */
  legendLineGap: number;
}

/**
 * Controls which features are available to the end user.
 * Developers can selectively enable/disable tools, UI elements, and interactions.
 * All features default to `true` (enabled) when not specified.
 */
export interface FeaturesConfig {
  // --- Drawing tools ---
  /** Enable drawing tools entirely. When false, no drawing tool can be activated. */
  drawings?: boolean;
  /** Whitelist of allowed drawing tool types. When set, only these tools are available. */
  drawingTools?: DrawingToolType[];
  /** Allow magnet/snap for drawing anchors. When false, `setDrawingMagnet(true)` is ignored. */
  drawingMagnet?: boolean;
  /** Enable undo/redo for drawings (Ctrl+Z / Ctrl+Y) */
  drawingUndoRedo?: boolean;

  // --- Trading ---
  /** Enable trading features (orders, positions, context menu) */
  trading?: boolean;
  /** Right-click menu for placing orders. Default `false` — opt in explicitly. */
  tradingContextMenu?: boolean;
  /**
   * The order book drawn on the plot (`setDepthData`, `setDepthOverlay`), for a
   * chart that only shows prices: it needs no orders and no trading UI, so it
   * works with `trading: false`. Default `false`; `true` also turns the overlay on.
   */
  depth?: boolean;
  /**
   * A "+" by the price axis, level with the crosshair; a click on it emits
   * `priceAxisAdd` with the price. Default `false` (ChartWidget turns it on).
   */
  priceAxisAddButton?: boolean;

  // --- Indicators ---
  /** Enable indicator overlays and panels */
  indicators?: boolean;
  /** Whitelist of allowed indicator IDs. When set, only these are available. */
  indicatorIds?: string[];

  // --- Interactions ---
  /** Enable mouse/touch pan */
  panning?: boolean;
  /** Enable mouse wheel / pinch zoom */
  zooming?: boolean;
  /** Enable crosshair */
  crosshair?: boolean;
  /**
   * The floating OHLCV tooltip beside the crosshair. `true`: it follows the
   * pointer as it hovers. `'hold'`: it shows only while a mouse press is held
   * still on the plot (half a second, the wait of a long press), then follows
   * the pointer until the button is let go; the chart does not pan meanwhile,
   * and a pointer that only hovers shows none. `false`: never. Trading charts
   * mostly keep to the top-left legend (`legend`) and ask for the popup with a
   * press: `ChartWidget` starts on `'hold'`, `Chart` on `true`. A finger's long
   * press pins a tooltip at its bar whatever this is, as Alt-click does.
   */
  crosshairTooltip?: boolean | 'hold';
  /** Enable keyboard shortcuts (arrows, +/-, Home/End, Space) */
  keyboard?: boolean;

  // --- UI elements ---
  /** Show price axis */
  priceAxis?: boolean;
  /** Show time axis */
  timeAxis?: boolean;
  /** Show grid lines */
  grid?: boolean;
  /** Show OHLCV legend overlay */
  legend?: boolean;
  /** Tag each indicator line's latest value on its value axis. Default false: the legend shows the values. */
  indicatorValueLabels?: boolean;
  /**
   * Move the price axis's tags apart where they would cover one another: the
   * last price's stays on its line, those above it go up and those below it
   * down (orders, positions, bid/ask, high/low, limits). Default true; false
   * keeps each tag on its line.
   */
  alignAxisLabels?: boolean;
  /**
   * While a drawing is selected or being drawn, tint the price axis from its
   * lowest to its highest price and the time axis from its first to its last
   * time, and label each end in the drawing's colour. Default true.
   */
  drawingAxisSpans?: boolean;
  /** Show volume bars below candles */
  volume?: boolean;
  /** Show watermark text */
  watermark?: boolean;

  // --- Features ---
  /** Enable chart state save/load */
  saveLoad?: boolean;
  /** Enable screenshot capture */
  screenshot?: boolean;
  /** Enable price alerts */
  alerts?: boolean;
  /** Enable bar replay */
  replay?: boolean;
  /** Show session break lines (day separators) */
  sessionBreaks?: boolean;
  /**
   * Draw the marks given with `setMarks` (headlines, earnings dates) as badges
   * at the foot of the price pane, and let the pointer read them. Default
   * `true`; `false` hides them and keeps them.
   */
  marks?: boolean;
  /** Show bar countdown timer (time until current candle closes). When false it stays hidden. */
  barCountdown?: boolean;
  /** Enable compare/overlay symbols. When false, `addCompareSymbol` does nothing. */
  compareSymbols?: boolean;
  /** Enable data export (CSV/JSON). When false, `exportVisibleData` / `exportAllData` do nothing. */
  dataExport?: boolean;
  /** Allow the logarithmic price scale. When false, switching to it is ignored. */
  logScale?: boolean;

  // --- Timeframes ---
  /**
   * Whitelist of timeframes. When set, `setTimeframe` ignores any other, and
   * ChartWidget offers only these.
   */
  timeframes?: TimeFrame[];
  /** ChartWidget: timeframes on the quick-access bar until the user changes them. */
  defaultTimeframeFavorites?: TimeFrame[];
}

export interface ChartOptions {
  width?: number;
  height?: number;
  /** Default `'candlestick'`. */
  chartType?: ChartType;
  theme?: ThemeName | Theme;
  /**
   * Fit the price axis to the bars on view as they move (default `true`).
   * `false` holds the range on screen; each new series (the first bars,
   * `setData`'s, a stream's symbol or timeframe switch) is still fitted once,
   * and bars that come one by one into an empty chart until they fill it.
   */
  autoScale?: boolean;
  /**
   * Fit the price axis to the bars alone: indicators and compare lines on it
   * may run off the plot, where one far from the price would press the bars
   * flat. Default `false`. Change it with `chart.setScalePriceOnly`.
   */
  scalePriceOnly?: boolean;
  /**
   * How much room the chart leaves around its bars: `'comfortable'` (the
   * default) or `'compact'`, the chart as it was before 2.0 (see
   * `ChartDensity`). `barLayout` and `rightMargin` win over it. Change it
   * with `chart.setDensity`. ChartWidget sets it from its `ui.density`.
   */
  density?: ChartDensity;
  /** Empty slots past the newest bar when the chart rests at its end. Default 8 (5 when `density` is `'compact'`). */
  rightMargin?: number;
  minBarSpacing?: number;
  maxBarSpacing?: number;
  /**
   * How a bar fills its slot: `'golden'` (the default), the body φ⁻¹ of the
   * slot at every zoom (more bars on screen, air between them), or
   * `'classic'`, a 2 px gap (the default when `density` is `'compact'`).
   * Change it with `chart.setBarLayout`.
   */
  barLayout?: BarLayout;
  /** The grid's lines: shorthand for the `grid.*` overrides. */
  grid?: GridOptions;
  /** The crosshair's mode, and its lines: shorthand for the `crosshair.*` overrides. */
  crosshair?: CrosshairOptions;
  /**
   * Style overrides to start with, on the host's layer: any part of the
   * chart's look, by key (`'grid.vertical.visible': false`,
   * `'series.candlestick.upColor': '#26a69a'`, which colours the rising
   * candles' wicks too). `CHART_STYLE_KEYS` lists the keys; see
   * `chart.applyOverrides`.
   */
  overrides?: ChartStyleOverridesPatch;
  priceAxis?: PriceAxisOptions;
  timeAxis?: TimeAxisOptions;
  watermark?: WatermarkConfig;
  /** How the order book is drawn once `features.depth` is on and `setDepthData` has fed it (`setDepthOverlay`). */
  depthOverlay?: DepthOverlayConfig;
  /** Start with logarithmic price scale */
  logScale?: boolean;
  /** Session break line configuration */
  sessionBreaks?: SessionBreakOptions;
  /** Feature toggles — control what users can access */
  features?: FeaturesConfig;
  /**
   * The BCP 47 locale numbers are written in: grouping and decimal marks on
   * the axis, the legend, tooltips, labels and volumes ('de-DE': 72.202,13).
   * `'ko-KR'` also writes volumes in 만, 억 and 조. Defaults to 'en-US'.
   * ChartWidget's settings offer en-US, en-GB, en-IN, de-DE, fr-FR, es-ES,
   * it-IT, pt-BR, ru-RU, tr-TR, vi-VN, id-ID, th-TH, zh-CN, zh-TW, ja-JP and ko-KR.
   */
  numberLocale?: string;
  /**
   * Free panning (default `true`): drag past the newest bar
   * into empty future space, or past the oldest bar, until `panLimits.minVisibleBars`
   * bars remain. `false` restores the pre-1.3 clamp (newest bar stops at its
   * resting position).
   */
  freePan?: boolean;
  /**
   * Time zone for the time axis, crosshair, tooltip, day breaks and range
   * presets: an IANA zone (`'America/New_York'`, daylight saving included), a
   * fixed offset in minutes east of UTC, `'exchange'` for the symbol's zone
   * or else its market's (`setTimeZone`), or null (default) for the browser's.
   */
  timeZone?: string | number | null;
  /**
   * Show a price scale on the left too. It carries the overlays put on it
   * (`addIndicator(…, { scale: 'left' })`), else it mirrors the price scale.
   * It shows by itself once an overlay is on it.
   */
  leftPriceScale?: boolean;
  /** Bounds for free panning. */
  panLimits?: { minVisibleBars?: number };
  /**
   * The highest device pixel ratio the chart draws at. Default 2: a 3x phone
   * screen is drawn at 2x, 56% fewer pixels and less than half the canvas
   * memory for lines barely softer. `Infinity` draws at the screen's own.
   */
  maxPixelRatio?: number;
  /**
   * Bring the chart's first bars in from left to right, over half a second,
   * as it is first drawn (default `false`, and `true` in `ChartWidget`, whose
   * `chartOptions` turn it off). Once in a chart's life: not when
   * the symbol or timeframe changes, nor on a tick or a page of older bars.
   * The axes and the legend are there from the start. A reader who asked the
   * system for less motion sees the bars at once.
   */
  entrance?: boolean;
  /**
   * Stop drawing while no one can see the chart: scrolled off screen, or the
   * page hidden (another tab, the app in the background). Data, indicators
   * and alerts keep up; the frame missed is drawn on return. Default true.
   * `suspend()` / `resume()` pause it from the host (a WebView's app paused).
   */
  pauseWhenHidden?: boolean;
  /**
   * For a chart on a page that scrolls (an article, a phone screen): a
   * one-finger vertical swipe and the plain mouse wheel scroll the page; a
   * sideways swipe or wheel pans the chart, and two fingers or Ctrl + wheel (a
   * trackpad pinch) zoom it. Presses on drawings, lines and axes stay the chart's.
   * Default false: the chart takes every gesture over it.
   */
  pageScroll?: boolean;
  /**
   * How narrow a bar slot may get to fit a long series on screen (zooming
   * out, `fitContent`, the 'All' range), px. Default 0.25: four bars a pixel,
   * so 26 years of daily bars don't all fit on a laptop screen. Down to 0.02
   * (50 bars a pixel); below a pixel bars are drawn a pixel column at a time.
   */
  minBarUnit?: number;
  /**
   * How prices read on the price scale and everything that prints one (axis,
   * crosshair, last-price tag, legend, tooltip, orders, alerts, drawings): a
   * function of yours, or fractions of a point (a bond in 32nds: `101'16`).
   * Indicator panes keep their own numbers. Default: decimals.
   */
  priceFormat?: PriceFormatter | PriceFraction;
  /** How times read on the time axis, the crosshair and the tooltip. Default: the chart's own. */
  timeFormatter?: TimeFormatter;
  /** Settings of Renko, Line Break, Kagi, Point & Figure and range bars. */
  chartTypeOptions?: ChartTypeOptions;
  /** Mark the highest high and lowest low on screen with a line and a price tag. */
  highLowLines?: boolean;
  /** The shapes the chart draws: price tags, axis pills and order badges square (default), rounded or pills. */
  shapes?: import('./theme.js').ShapeConfig;
  /**
   * The face and sizes of the chart's own text (the axes, the tags, the
   * crosshair's pills) over every theme: `{ family: MONO_FONT_FAMILY }` for
   * monospaced figures, where the default is a sans face whose digits are
   * one width (`FIGURES_FONT_FAMILY`). The
   * legend takes the face, at its own size
   * (`chart.setLegend({ fontSize })`); in a widget its face and size come
   * from the look (`ui.font`). Change it with `chart.setFont`.
   */
  font?: Partial<import('./theme.js').FontConfig>;
  /**
   * The chart for screen readers: a summary, what is on screen after the keys
   * move it, comma and period to read the bars. On by default; labels in your
   * language here; `false` leaves it out.
   */
  a11y?: false | { labels?: Partial<import('./a11y.js').ChartA11yLabels> };
  /**
   * What draws the plot and panes: `'canvas'` (Canvas 2D, the default),
   * `'webgl'` (WebGL 2 on the GPU, Canvas 2D where it can't be had) or
   * `'auto'` (WebGL 2 where the GPU is a real one). On the GPU go the grid,
   * sessions, series, compare lines, indicators and panes; text, drawings,
   * orders, axes and the crosshair stay Canvas 2D, as does anything the GPU
   * can't draw the same. The WebGL code loads only when asked for. At most 8
   * charts on a page draw with WebGL at once (`setMaxWebGLCharts`), the rest
   * with Canvas 2D until one lets go; a chart whose WebGL context is lost
   * draws with it again if the browser hands it back. See `rendererChange`.
   */
  renderer?: 'canvas' | 'webgl' | 'auto';
  /**
   * Where indicators are computed in full (on `setData`, a new symbol or
   * interval, a new indicator or new parameters): `'off'` (the default) on
   * the main thread; `'auto'` in a Web Worker the package ships when the
   * series has 50,000 bars or more, so the page keeps drawing and answering
   * input meanwhile: the results are taken back a slice of bars at a time,
   * and the lines show once they are all in. One worker serves every chart
   * on the page; its code loads the first time it is needed. Built-in
   * indicators reading the bars or a price go there; those reading another
   * indicator's line, another symbol, and yours (`registerIndicator`) stay
   * on the main thread, as do live ticks. Until a result arrives the chart
   * keeps drawing the previous output: after a new symbol or interval, the
   * previous series' lines; for an indicator just added, nothing. Reading
   * values (`getIndicatorOutput`, an export) computes them at once instead,
   * so a read is never out of date; an alert on a line still in the worker
   * is checked when it lands. Where workers are not available (a
   * server, jsdom) or the page's Content Security Policy refuses `blob:`
   * workers, everything is computed on the main thread.
   */
  indicatorWorker?: 'off' | 'auto';
  /**
   * Show the bars outside the symbol's regular hours (`SymbolInfo.sessions`):
   * pre- and post-market. Default true; bars a day or longer are never left out.
   */
  extendedHours?: boolean;
}

/** A price in your words, e.g. `(p) => '$' + p.toFixed(2)`. */
export type PriceFormatter = (price: number) => string;

/**
 * Prices in fractions of a point: `denominator` 32 prints 101.5 as `101'16`.
 * `subDenominator` 2 or 4 splits each fraction in halves or quarters, printed
 * as a last digit the way futures quote them (`101'165` is 101 and 16½ 32nds).
 */
export interface PriceFraction {
  denominator: number;
  subDenominator?: number;
}

/** Where a time is printed, for a `TimeFormatter`. */
export interface TimeFormatContext {
  /**
   * Axis labels, by the calendar step their bar starts: `'year'` (a new
   * year), `'month'`, `'day'` (a new day), `'time'` (within a day).
   * `'crosshair'`: the crosshair's label and the tooltip.
   */
  kind: 'year' | 'month' | 'day' | 'time' | 'crosshair';
  /** The chart's time zone: an IANA name, minutes east of UTC, or null for the browser's. */
  timeZone: string | number | null;
}

/** A time (ms since the epoch) in your words. */
export type TimeFormatter = (time: number, context: TimeFormatContext) => string;

export interface SessionBreakOptions {
  visible?: boolean;
  color?: string;
  lineStyle?: LineStyle;
  lineWidth?: number;
}

export interface GridOptions {
  visible: boolean;
  hLineColor?: string;
  vLineColor?: string;
  hLineStyle?: LineStyle;
  vLineStyle?: LineStyle;
}

/**
 * What the pointer looks like over the chart. `'cross'` draws the crosshair's
 * lines with a crosshair cursor; `'dot'` draws the same lines with a small dot
 * for a cursor; `'arrow'` draws no lines, with the arrow cursor, while the
 * price and the time still follow the pointer on the axes.
 */
export type CrosshairCursor = 'cross' | 'dot' | 'arrow';

export interface CrosshairOptions {
  mode: 'normal' | 'magnet' | 'hidden';
  /** What the pointer looks like over the chart (see `CrosshairCursor`). Default `'cross'`. */
  cursor?: CrosshairCursor;
  hLine?: CrosshairLineOptions;
  vLine?: CrosshairLineOptions;
}

export interface CrosshairLineOptions {
  visible?: boolean;
  color?: string;
  style?: LineStyle;
  width?: number;
  labelVisible?: boolean;
  labelBackground?: string;
}

export interface PriceAxisOptions {
  visible?: boolean;
  width?: number;
  position?: 'left' | 'right';
  scaleType?: 'linear' | 'log' | 'percentage';
}

export interface TimeAxisOptions {
  visible?: boolean;
  height?: number;
}

export interface WatermarkConfig {
  text: string;
  color?: string;
  fontSize?: number;
}

export interface PriceFormat {
  type: 'price' | 'percent' | 'volume';
  precision?: number;
  minMove?: number;
}

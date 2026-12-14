import type { DataSeries, TimeFrame } from './ohlc.js';
import type { Rect, ViewportState } from './rendering.js';
import type { LineStyle } from './chart.js';
import type { BuiltInIndicators } from './builtInIndicators.js';
import type { Theme } from './theme.js';
import type { SymbolInfo } from './symbol.js';

export type IndicatorPlacement = 'overlay' | 'panel';

/** An indicator's inputs, by name. */
export type IndicatorParamValues = Record<string, number | string | boolean>;

/** A number; text is read as one (`'14'`, a form field's value). */
export type NumberParam = number | string;

/** The id of a built-in indicator (`'rsi'`, `'bb'` …): the keys of `BuiltInIndicators`. */
export type BuiltInIndicatorId = keyof BuiltInIndicators;

/** A built-in indicator's id, or the id of one a plugin registered. */
export type IndicatorId = BuiltInIndicatorId | (string & {});

/**
 * The inputs `chart.addIndicator(id, params)` takes for an id: a built-in's
 * own (`BuiltInIndicators['rsi']['params']`), so a misspelt one fails the
 * type check, or any for another id.
 */
export type IndicatorParamsFor<Id extends string> = Id extends BuiltInIndicatorId
  ? BuiltInIndicators[Id]['params']
  : IndicatorParamValues;

/**
 * How a plot is drawn. `'markers'` marks the bars that have a value (a turn,
 * a signal): a shape at the value, above or below the bar, or at the top or
 * the bottom of the pane (`position`). `'background'` shades the whole
 * height of the pane behind each bar that has a value (a session, a state),
 * usually coloured bar by bar (`colorBy`), at the plot's `opacity` (default
 * 0.1, so a plain colour is a faint shade; a colour see-through of its own
 * keeps its alpha, times the opacity; `opacity: 1` paints it as it is). Neither is a line: they get no
 * value in the legend, no tag on the axis and no column in an export.
 * `'area'` is a line with the space between it and zero (or its `base`)
 * shaded under it, faintly (its `opacity` is the shade's: 0.2 unless set). `'barColor'`
 * paints the price bars it has a value at in its colour (usually one a bar,
 * `colorBy`), over candles and OHLC bars, under every indicator's lines; not
 * on other chart types (hollow candles, Heikin-Ashi, Renko, a line), not
 * from the left scale or a pane, and not zoomed out below a pixel a bar. It
 * is no value either. `'candles'` draws a candle a bar from four fields:
 * its `candle` names the open, the high and the low, and `key` is the
 * close (Heikin-Ashi of the prices in a pane, a spread's candles). Its wick
 * and body take the plot's colour (`colorBy`, `paletteBy`, or `tone:
 * 'sign'` with `downColor` for a candle that closes under its open), a bar
 * without all four has none, and its pane
 * is fitted to the highs and the lows. Zoomed out below a pixel a bar, each
 * is a line from its low to its high. Its value is the close.
 */
export type IndicatorPlotKind = 'line' | 'histogram' | 'dots' | 'step' | 'markers' | 'background' | 'area' | 'barColor' | 'candles';

/**
 * The shape of a markers plot's marks. `'cross'` is upright, `'xCross'`
 * turned. A label is a bubble that holds the plot's `text`, its tip up
 * (`'labelUp'`, for a mark under its bar) or down (`'labelDown'`, over it).
 */
export type IndicatorMarkerShape =
  | 'dot' | 'triangleUp' | 'triangleDown' | 'arrowUp' | 'arrowDown' | 'square' | 'diamond'
  | 'cross' | 'xCross' | 'labelUp' | 'labelDown';

/**
 * Where a markers plot puts its mark on a bar: at its value, above the
 * bar's high or below its low, or at the top or the bottom of the pane.
 * Above and below are read on the price pane; in a pane of its own such a
 * mark is at its value. The top and the bottom are read on any pane.
 */
export type IndicatorMarkerPosition = 'value' | 'aboveBar' | 'belowBar' | 'top' | 'bottom';

/** The output fields a candles plot reads each candle's open, high and low from. */
export interface IndicatorCandleFields {
  open: string;
  high: string;
  low: string;
  /**
   * The output field that holds, on each bar, the index into the output's
   * `palette` of the colour of the candle's wick, over and under its body.
   * A bar without it, or with no place in the palette, has its wick in the
   * body's colour. Zoomed out below a pixel a bar, where a candle is a line
   * from its low to its high, the line is in this colour. An OHLC bar
   * (`candleShape: 'bar'`) is in its one colour.
   */
  wickColor?: string;
  /**
   * The output field that holds, on each bar, the index into the output's
   * `palette` of the colour of the body's border, a pixel wide inside the
   * body's rectangle. A bar without it, or with no place in the palette,
   * has none: its body is all in the body's colour. A body too thin for an
   * inside is all border.
   */
  borderColor?: string;
}

/**
 * How long a markers plot's arrows are, bar by bar: each as long as its
 * bar's measure against the largest among the bars in view.
 */
export interface IndicatorMarkLength {
  /**
   * The output field that holds each bar's measure, read without its sign.
   * The largest is looked for on every bar in view that has the field,
   * marked by this plot or not: two plots that name one field (arrows up
   * and arrows down) are on one scale.
   */
  by: string;
  /** The shortest an arrow is drawn, in CSS pixels from its tip to its tail (2 to 200); default 5, or `max` when that is less. */
  min?: number;
  /** How long the arrow of the largest measure in view is, in CSS pixels (to 200, no less than a `min` that is set); default 60. */
  max?: number;
}

/**
 * What a candles plot draws on each bar: a candle, or an OHLC bar (a line
 * from the low to the high, a tick to its left at the open and one to its
 * right at the close).
 */
export type IndicatorCandleShape = 'candle' | 'bar';

/**
 * One series an indicator draws from a field of its output: a line, a
 * histogram, dots. Fields of the output that no plot names are not drawn
 * (flags, running state) and are left out of scales, legends and labels.
 */
export interface IndicatorPlot {
  /** The output field (`IndicatorValue` key) it is drawn from. */
  key: string;
  /** Short name: "Signal", "%K", "Upper". */
  title: string;
  /** Index into `style.colors` it is drawn in (its up colour when two-tone). */
  color: number;
  /** Default `'line'`. */
  kind?: IndicatorPlotKind;
  /** For `kind: 'candles'`: the output fields of each candle's open, high and low; `key` is its close. */
  candle?: IndicatorCandleFields;
  /**
   * For `kind: 'candles'`: `'bar'` draws an OHLC bar on each bar in place
   * of a candle, as the chart draws its own bars; default `'candle'`.
   * Zoomed out below a pixel a bar, either is a line from the low to the
   * high.
   */
  candleShape?: IndicatorCandleShape;
  /** For `kind: 'markers'`: the shape of its marks; default `'dot'`. */
  shape?: IndicatorMarkerShape;
  /** For `kind: 'markers'`: where a mark goes on its bar; default `'value'`. */
  position?: IndicatorMarkerPosition;
  /**
   * For `kind: 'markers'`: a character drawn as each mark in place of its
   * shape, in the mark's colour: a letter, a figure, a sign. Of several,
   * the first is drawn; a blank is none. `size` is then its height, and
   * unset it is as high as the chart's words. A viewer who picks another
   * shape than the plot's gets that shape, and zoomed out below a pixel or
   * so a bar the plot's `shape` is drawn.
   */
  char?: string;
  /**
   * For `kind: 'markers'`: words by each mark, on the side away from its bar
   * (in the bubble of a label). `\n` starts a new row. At the pane's top, on
   * a narrow chart, they are behind its legend. Zoomed out below a
   * pixel or so a bar, only the marks are drawn.
   */
  text?: string;
  /** Their colour; unset: the chart's text colour, or one that reads on a label's bubble. */
  textColor?: string;
  /**
   * For `kind: 'markers'`: its words coloured bar by bar, in colours of
   * their own: an output field that holds, at each bar, the index into the
   * output's `palette` the words by that bar's mark are written in. A bar
   * without it, or with no colour at that index, has `textColor`, or what
   * words have with none. Words given a colour are written by a mark that
   * is not seen too; words in a colour that is not seen are not written.
   */
  textPaletteBy?: string;
  /**
   * For `kind: 'markers'`: its marks, in CSS pixels across (2 to 40), until
   * the viewer sets a size of their own; unset: as wide as the bars allow,
   * 4 to 8 px. A label with words is as large as its words.
   */
  size?: number;
  /**
   * For `kind: 'markers'` drawn as arrows (`'arrowUp'`, `'arrowDown'`):
   * each arrow as long as its bar's measure, the largest in view `max`
   * long and the others in proportion, none under `min`. Its head stays as
   * wide as a mark, and it is placed as a mark of its length: over or
   * under its bar, the end by the bar a gap from it and the other away; on
   * an inverted scale it turns over with its side, and points at its bar
   * still. A bar without a measure has an arrow the size of a mark. The
   * lengths are for the marks drawn as arrows, the plot's shape or the
   * viewer's pick: another shape, or a `char`, is drawn as without them.
   * The lengths change as the view moves: they compare the bars in view,
   * and zoomed out below a pixel a bar the longest of a pixel column is
   * the one drawn.
   * An arrow longer than the room its pane has for it is cut at the pane's
   * edge.
   */
  length?: IndicatorMarkLength;
  /**
   * Two-tone: drawn bar by bar in `color` or `downColor`, by the value's
   * sign (`'sign'`, zero counts as up) or by another output field that is
   * 1 for up (`{ field }`).
   */
  tone?: 'sign' | { field: string };
  /** Index into `style.colors` of the down colour of a two-tone plot. */
  downColor?: number;
  /**
   * Coloured bar by bar: an output field that holds, at each bar, the index
   * into `style.colors` the plot is drawn in there. A bar without it, or
   * with no colour at that index, is drawn in `color`. A line's stretch
   * between two bars takes the colour of the bar it ends on. Over `tone`
   * when both are set.
   */
  colorBy?: string;
  /**
   * Coloured bar by bar in colours of its own: an output field that holds,
   * at each bar, the index into the output's `palette` the plot is drawn in
   * there (a script's colours, known only once it runs). Over `colorBy`
   * where both name a colour. Each colour in view is drawn as a pass over
   * the bars in view: a few dozen cost little, a gradient of hundreds that
   * many passes a frame.
   */
  paletteBy?: string;
  /**
   * Its own line width, whatever the indicator's (`lineWidths[0]`): a thin
   * guide such as a channel's middle line. A width the style gives for its
   * own place in `lineWidths`, after the first, still wins.
   */
  width?: number;
  /** How it is dashed until its style (`style.plots[key].lineStyle`) says otherwise; default `'solid'`. */
  lineStyle?: LineStyle;
  /**
   * For `kind: 'histogram'` and `'area'`: the value its columns grow from,
   * up or down, or its shade is drawn to; default 0. A histogram's pane
   * keeps it in view, in place of zero.
   */
  base?: number;
  /** For `kind: 'dots'`: a line through the dots too, at the plot's width and dash, broken where a bar has no value. */
  join?: boolean;
  /**
   * A dotted line across the pane at its last value, in the colour it has
   * there and as strong as its line: the last that has one among the last
   * 500 places it draws, those past the last bar counted. None when that
   * value is off the pane, or for a plot that draws no value (marks, a
   * background, bar colours).
   */
  trackPrice?: boolean;
  /** Its strength, 0 to 1, for a line that should sit back (bands around a line); default 1. */
  opacity?: number;
  /**
   * An output field that numbers periods (`'session'`): the line breaks
   * between two bars of different periods, except where each is a period of
   * its own (daily bars of a daily average, joined into one line).
   */
  breakOn?: string;
}

/**
 * A fill shaded from one colour to another, bar by bar: the output fields
 * that hold, at each bar, the two values it runs between and the index
 * into the output's `palette` of the colour at each.
 */
export interface IndicatorFillGradient {
  /** The value the first colour is at. */
  top: string;
  /** The value the second colour is at. */
  bottom: string;
  /** The colour at `top`, and beyond it. */
  topColor: string;
  /** The colour at `bottom`, and beyond it. */
  bottomColor: string;
}

/** A shaded area between two of an indicator's plots (a channel's band). */
export interface IndicatorFill {
  /** The keys of the two plots it fills between; only where both have a value. */
  between: readonly [string, string];
  /** Index into `style.colors` it is shaded in. */
  color: number;
  /** Its strength, 0 to 1; default 0.1. A colour see-through of its own (`#rrggbbaa`) is shaded at its own alpha times this. */
  opacity?: number;
  /**
   * Coloured bar by bar: an output field that holds, at each bar, the index
   * into `style.colors` it is shaded in there; the stretch between two bars
   * takes the colour of the bar it ends on. A bar without it is shaded in
   * `color`.
   */
  colorBy?: string;
  /** As a plot's `paletteBy`: an index into the output's `palette` at each bar, over `colorBy`. */
  paletteBy?: string;
  /**
   * Shaded from one colour to another, up and down, on the bars that say
   * so: the stretch that ends on a bar with all four of these fields runs
   * from its top colour at its top value to its bottom colour at its bottom
   * value, and is in that colour beyond each, whichever of the two values
   * is the higher. The values need not be the plots': a band may take the
   * part of a wider gradient it stands in. A bar without one of the four,
   * or whose colour is no place in the palette, is shaded plain, as its
   * `paletteBy`, its `colorBy` or `color` says. Zoomed out below a pixel a
   * bar, a pixel column is shaded whole, as the last bar in it with the
   * four says.
   */
  gradient?: IndicatorFillGradient;
  /**
   * An output field that says where it is shaded: only the stretches that
   * end on a bar with a number under it (the last bars alone, a session).
   * Unset: wherever both plots have a value.
   */
  where?: string;
  /**
   * Shaded across the bars where one of its plots has no value, straight
   * from the last bar that has both to the next one that does, in that
   * bar's colour; default false: it breaks there. From a view inside a
   * gap, the bar it starts on and the one it ends on are looked for
   * 100,000 bars each way.
   */
  acrossGaps?: boolean;
}

/** The value scale of an indicator's pane. */
export interface IndicatorScale {
  /** Fixed lower bound (RSI: 0); unset follows the visible values. */
  min?: number;
  /** Fixed upper bound (RSI: 100); unset follows the visible values. */
  max?: number;
  /** Keep zero in view (oscillators around zero, histograms). */
  zero?: boolean;
}

/**
 * What kind of value an input takes, which decides how it is edited:
 * - `'int'`: a whole number, stepped by 1 (a period);
 * - `'number'`: any number (a multiplier);
 * - `'boolean'`: on or off;
 * - `'choice'`: one of `options`;
 * - `'source'`: a price or another indicator's line;
 * - `'color'`: a `#rrggbb` colour;
 * - `'text'`: free text.
 */
export type IndicatorInputKind = 'int' | 'number' | 'boolean' | 'choice' | 'source' | 'color' | 'text';

/** One of a choice input's values, with the label shown for it. */
export interface IndicatorInputOption {
  value: string | number;
  label: string;
}

/** How a parameter is edited. Types not described here are inferred from the default value. */
export interface IndicatorInputSpec {
  /**
   * What kind of value it takes. Unset, it is read from the rest of the spec
   * and the default: `source`, `options`, then the default's type (a number
   * is `'number'`, stepped by 1 when whole; a `#rrggbb` text `'color'`).
   * Only a declared `'int'` is rounded as it is typed.
   */
  kind?: IndicatorInputKind;
  /** Label in settings; defaults to the parameter name in words. */
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  /**
   * A choice among these values: each a value, or a value with the label
   * the settings dialog shows for it (`{ value: 'ema', label: 'EMA' }`), in
   * your app's language. A plain value shows as the widget names it, else
   * as it is.
   */
  options?: readonly (string | number | IndicatorInputOption)[];
  /**
   * A price source: `'close'`, `'hl2'`… or another indicator's line
   * (`'ind:<instanceId>:<key>'`). The indicator then reads it as `close`.
   */
  source?: boolean;
}

export interface IndicatorDescriptor {
  id: string;
  name: string;
  placement: IndicatorPlacement;
  defaultConfig: Record<string, unknown>;
  /** Short name for legends ("RSI"); defaults to the id in capitals. */
  shortName?: string;
  /** What it draws, in drawing order. Without it every output field counts as drawn. */
  plots?: readonly IndicatorPlot[];
  /** Areas shaded between two of its plots, drawn under the plots. */
  fills?: readonly IndicatorFill[];
  /** Its pane's value scale (panel indicators). */
  scale?: IndicatorScale;
  /** Default horizontal reference levels (RSI 30 / 70), drawn by the chart and editable per instance. */
  levels?: readonly number[];
  /**
   * How some of its levels are drawn, by price (the first look of a price):
   * a colour (then whole, not faint), a dash, a name. A level without one,
   * or one the viewer moved off its price, is drawn faint and dashed in the
   * axis colour.
   */
  levelLooks?: readonly IndicatorLevelLook[];
  /** How its parameters are edited, by parameter name. */
  inputs?: Readonly<Record<string, IndicatorInputSpec>>;
  /**
   * The group it is listed under in the widget's indicator picker: one of
   * the built-in kinds, or a group of your own (`{ id, label }`), listed
   * before them in the order their first indicators were registered.
   * Unset: "other" (built-ins have theirs). Code that needs only the kind
   * reads `indicatorCategory(descriptor)`.
   */
  category?: IndicatorCategory | IndicatorGroup;
  /**
   * Whether it counts days, weeks or months in the exchange's zone
   * (`config.exchangeTimeZone`): a change of the zone computes again only
   * the indicators that do and those that read their lines. Unset, a plugin
   * of your own is taken to, and a built-in that doesn't say so is not.
   */
  readsExchangeTimeZone?: boolean;
  /**
   * Whether its values depend on the chart's interval (`config.interval`):
   * a change of it computes again only the indicators that say so and those
   * that read their lines.
   */
  readsInterval?: boolean;
  /**
   * Whether its values depend on what the chart's symbol is
   * (`config.symbol`): a change of it computes again only the indicators
   * that say so and those that read their lines.
   */
  readsSymbol?: boolean;
  /**
   * Whether its values depend on the chart's colours
   * (`config.chartColors`): a change of the theme computes again only the
   * indicators that say so and those that read their lines.
   */
  readsChartColors?: boolean;
  /**
   * Whether its values depend on the bars in view (`config.visibleRange`):
   * the chart tells only these, a moment after the view stops moving, and
   * computes them again.
   */
  readsVisibleRange?: boolean;
  /**
   * The look it starts with: a style, or one for each theme the chart draws
   * with (`(theme) => style`, the theme with the chart's style overrides on
   * it), which an instance follows when the theme changes. Under the
   * viewer's saved default (`chart.setIndicatorDefaults`) and an instance's
   * own; a part it doesn't give comes from the chart (the series palette, a
   * 1.5 px line). Its colours, line widths and opacity are read; a part of
   * an instance still equal to what the theme gave counts as the theme's.
   * What the theme gives is left out of a saved layout, so a layout opened
   * in another theme takes that theme's look.
   */
  defaultStyle?: IndicatorStyleConfig | ((theme: Theme) => IndicatorStyleConfig);
  /**
   * The moments it says (a cross, a signal) a viewer can be told of: the
   * widget's alert form lists each as "<name>: <title>", and an alert set on
   * one fires as it turns true. Each is an output field, 1 on the bars it
   * holds and 0 on the others; it is not drawn. Declare `plots` beside them:
   * without, every field (these too) counts as a line on the scale.
   */
  alertConditions?: readonly IndicatorAlertCondition[];
}

/** How one of an indicator's levels is drawn (`IndicatorDescriptor.levelLooks`). */
export interface IndicatorLevelLook {
  /** The level it is the look of. */
  price: number;
  color?: string;
  /** Default `'dashed'`. Without a colour, in the axis colour, faint. */
  lineStyle?: LineStyle;
  /** How wide it is drawn, in CSS pixels (1 to 10); default 1. */
  width?: number;
  /** Its name ("Overbought"): not drawn, and not shown in the indicator settings yet. */
  title?: string;
}

/** A moment an indicator says, which a viewer can be told of (`IndicatorDescriptor.alertConditions`). */
export interface IndicatorAlertCondition {
  /** The output field: 1 on the bars it holds, 0 on the others. */
  key: string;
  /** Its name in the alert form: "Cross up". */
  title: string;
  /** What the alert says when it fires, unless the viewer writes their own. */
  message?: string;
}

/**
 * A group of your own in the widget's indicator picker, listed before the
 * built-in kinds: your app's indicators together, under its name.
 */
export interface IndicatorGroup {
  /** Tells groups apart: the indicators with the same id are listed together. */
  id: string;
  /** Its name in the picker, in the language your app shows; search finds its indicators by it too. */
  label: string;
}

/** The groups of the widget's indicator picker. */
export type IndicatorCategory =
  | 'movingAverages'
  | 'trend'
  | 'oscillators'
  | 'volatility'
  | 'volume'
  | 'bands'
  | 'patterns'
  | 'other';

export interface IndicatorConfig {
  id: string;
  instanceId: string;
  params: Record<string, number | string | boolean>;
  style?: IndicatorStyleConfig;
  visible?: boolean;
  /** Reference levels for this instance; unset uses the descriptor's `levels`. */
  levels?: number[];
  /**
   * Draw in another instance's pane, on its scale (a moving average applied
   * to RSI). Unset: the price pane for overlays, a pane of its own for panels.
   */
  pane?: string;
  /**
   * `'left'`: an overlay drawn on a price scale of its own on the left, fit
   * to its values (volume-like lines over price). Unset: the price scale.
   */
  scale?: 'left';
  /** The intervals it shows on; unset: all of them. */
  intervals?: IndicatorIntervals;
  /**
   * The exchange's IANA zone (`'Asia/Ho_Chi_Minh'`), which indicators that
   * start again each day, week or month count their days in: VWAP's
   * `anchor`, Session VWAP, the MTF moving average. Set by the chart, from
   * the symbol's `timeZone`, else the market's (`setSymbolInfo`,
   * `setMarket`), and never saved with a layout. Unset for UTC, and when
   * neither names a zone: UTC's days.
   */
  exchangeTimeZone?: string;
  /**
   * When the trading day starts, in minutes after midnight on the exchange's
   * clock, where it is not midnight: 1020 for a session opening at 17:00
   * that runs past midnight (CME's). The indicators that start again each
   * day, week or month start them there, the day named by the date it ends
   * on. Set by the chart from the symbol's sessions (`SymbolInfo.sessions`,
   * `tradingDayStart`), and never saved with a layout. Unset: midnight.
   */
  sessionStart?: number;
  /**
   * The chart's interval (`'5m'`, `'1d'`), as `setDataTimeframe` or the
   * stream says it. Set by the chart, and never saved with a layout. Unset:
   * not known.
   */
  interval?: string;
  /**
   * The chart's symbol, as far as it is known (`setSymbol`,
   * `setSymbolInfo`, the stream, `setMarket`). Set by the chart, and never saved with a layout. Unset:
   * not known.
   */
  symbol?: IndicatorSymbol;
  /**
   * The colours the chart is drawn in: its background and its text. Set by
   * the chart from its theme, and never saved with a layout. Unset: not
   * known.
   */
  chartColors?: IndicatorChartColors;
  /**
   * The times of the first and the last bar in view. Set by the chart a
   * moment after the view stops moving, for an indicator that reads it
   * (`readsVisibleRange`), and never saved with a layout. Unset: not known.
   */
  visibleRange?: IndicatorVisibleRange;
}

/** The colours the chart is drawn in (`config.chartColors`). */
export interface IndicatorChartColors {
  /** The chart's background. */
  background: string;
  /** Its text: a colour that stands out on the background. */
  foreground: string;
}

/** The bars in view (`config.visibleRange`), by their times, ms since the epoch. */
export interface IndicatorVisibleRange {
  /** The time of the first bar in view. */
  from: number;
  /** The time of the last bar in view. */
  to: number;
}

/** What an indicator is told of the chart's symbol (`config.symbol`). */
export interface IndicatorSymbol
  extends Pick<SymbolInfo, 'description' | 'exchange' | 'type' | 'currency' | 'pricePrecision' | 'minTick'> {
  /** Its ticker, `''` when only its market is known. */
  symbol: string;
  /** What a move of one in price is worth for one unit (`MarketConfig.contractMultiplier`); unset: 1. */
  pointValue?: number;
}

/** The kinds of interval an indicator's visibility is set for. */
export type IntervalUnit = 'ticks' | 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'months';

/**
 * The intervals an indicator shows on, by unit: `false` hides it on every
 * interval of that unit, `[from, to]` shows it on those counts only
 * (`hours: [1, 4]`: 1h to 4h). A unit left out shows it on all.
 */
export type IndicatorIntervals = Partial<Record<IntervalUnit, false | readonly [number, number]>>;

/** Which price scale an overlay is drawn on. */
export type OverlayScale = 'right' | 'left';

/**
 * One plot's own look, by its key (`'signal'`, `'upper'`). Its colour and
 * width stay in `colors` and `lineWidths`; this adds its dash, whether it
 * shows, and a markers plot's shape and size. Plots drawn from the
 * descriptor's `plots` follow it; an indicator that draws itself keeps to
 * its own look.
 */
export interface IndicatorPlotStyle {
  lineStyle?: LineStyle;
  /** False: not drawn, and no value tag or legend value. */
  visible?: boolean;
  /** A markers plot's shape, over the one its descriptor declares. */
  shape?: IndicatorMarkerShape;
  /**
   * A markers plot's marks, in CSS pixels across (2 to 40). `'auto'` or
   * unset: the size its descriptor declares, else as wide as the bars
   * allow, 4 to 8 px.
   */
  size?: number | 'auto';
}

export interface IndicatorStyleConfig {
  colors?: string[];
  lineWidths?: number[];
  opacity?: number;
  /** Each plot's own dash, visibility, and a mark's shape and size, by its key. */
  plots?: Record<string, IndicatorPlotStyle>;
}

/**
 * A point an indicator draws at: a bar, by its place among the chart's bars
 * (as the output's `series`; past the last bar is ahead of it), and a value
 * on the indicator's scale (a price on the price pane).
 */
export interface IndicatorPoint {
  bar: number;
  value: number;
}

/**
 * The face an indicator's text is written in: the chart's (`'default'`), or
 * a monospaced one, in which every glyph is as wide and figures line up from
 * one line to the next.
 */
export type IndicatorTextFont = 'default' | 'monospace';

/**
 * Text an indicator writes on its pane at a point (a pivot's "PH", a
 * signal's price): in a bubble that points at it, or as text alone.
 */
export interface IndicatorLabelDrawing {
  kind: 'label';
  at: IndicatorPoint;
  text: string;
  /**
   * Where the bubble sits: above the point, pointing down at it (default);
   * below it, pointing up; to its left or its right, pointing across; or on
   * it (`'center'`, no pointer). It turns to the point's other side when
   * there is no room on the one asked, or when the price legend covers it
   * there: then below or above it, else beside it, else (the legend over
   * the point itself) under the legend at the point's bar, with no pointer:
   * its height there is not its value.
   */
  position?: 'above' | 'below' | 'left' | 'right' | 'center';
  /** `'text'`: the words alone, no bubble. Default `'bubble'`. */
  style?: 'bubble' | 'text';
  /** The bubble's colour; unset: the indicator's first colour. */
  color?: string;
  /** The text's colour; unset: one that reads on the bubble (or the chart's text colour with none). */
  textColor?: string;
  /** Its size in px; unset: the chart's small text size. */
  size?: number;
  /** The side its lines are written from, when it has more than one (`\n`); default `'center'`. */
  align?: 'left' | 'center' | 'right';
  /** The face it is written in; default the chart's. */
  font?: IndicatorTextFont;
  /** Written in bold. */
  bold?: boolean;
  /** Written in italics. */
  italic?: boolean;
}

/** A straight line an indicator draws between two points, carried on past either if `extend` says so. */
export interface IndicatorLineDrawing {
  kind: 'line';
  from: IndicatorPoint;
  to: IndicatorPoint;
  /** Unset: the indicator's first colour. */
  color?: string;
  /** In px; default 1. */
  width?: number;
  lineStyle?: LineStyle;
  /** Carried on to the pane's edge past `to` (`'right'`), past `from` (`'left'`), both ways, or not (default). */
  extend?: 'none' | 'left' | 'right' | 'both';
}

/** A rectangle an indicator draws between two corners, with text in it if it has some. */
export interface IndicatorBoxDrawing {
  kind: 'box';
  from: IndicatorPoint;
  to: IndicatorPoint;
  /** Its border; unset: the indicator's first colour. `'transparent'` for none. */
  color?: string;
  /** Its inside; unset: none. */
  fill?: string;
  /** Its border's width in px; default 1. */
  width?: number;
  lineStyle?: LineStyle;
  /** Carried on to the pane's edge on its right, its left, both, or not (default). */
  extend?: 'none' | 'left' | 'right' | 'both';
  /** Written in it, a line under another at each `\n`. */
  text?: string;
  /** Unset: the border's colour. */
  textColor?: string;
  /** Its size in px; unset: the chart's small text size. */
  textSize?: number;
  /** Where across it the text is; default `'center'`. */
  align?: 'left' | 'center' | 'right';
  /** Where up and down it the text is; default `'middle'`. */
  verticalAlign?: 'top' | 'middle' | 'bottom';
  /** The face its text is written in; default the chart's. */
  textFont?: IndicatorTextFont;
  /** Its text in bold. */
  textBold?: boolean;
  /** Its text in italics. */
  textItalic?: boolean;
  /**
   * Its text broken into lines no wider than the box, at its spaces (a word
   * wider than the box, at its glyphs), besides at each `\n`, and broken
   * again as the box is made wider or narrower by a zoom; a hundred lines at
   * the most are written. Unset: a line is as long as it is written, past
   * the box's sides when it is longer.
   */
  textWrap?: boolean;
}

/** A line an indicator draws through many points, in their order. */
export interface IndicatorPolylineDrawing {
  kind: 'polyline';
  /** A point whose bar or value is NaN is passed over. */
  points: readonly IndicatorPoint[];
  /** Curved through its points, rather than straight from each to the next. */
  curved?: boolean;
  /** Carried on from the last point to the first. */
  closed?: boolean;
  /** Unset: the indicator's first colour. `'transparent'` for none. */
  color?: string;
  /** The inside of the shape its points make; unset: none. */
  fill?: string;
  /** In px; default 1. */
  width?: number;
  lineStyle?: LineStyle;
}

/** The space between two lines an indicator draws, filled; under its other shapes. */
export interface IndicatorLineFillDrawing {
  kind: 'lineFill';
  /** The two lines, as they are drawn (carried on where they are). */
  lines: readonly [IndicatorLineDrawing, IndicatorLineDrawing];
  color: string;
}

/** A place on an indicator's pane: one of its corners, edges, or its middle. */
export type IndicatorTablePosition =
  | 'top-left' | 'top-center' | 'top-right'
  | 'middle-left' | 'middle-center' | 'middle-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right';

/** A cell of a table an indicator draws. */
export interface IndicatorTableCell {
  /** Its column, from 0 at the left. */
  column: number;
  /** Its row, from 0 at the top. */
  row: number;
  /** A line under another at each `\n`. */
  text?: string;
  /** What it is painted; unset: nothing over the table's background. */
  color?: string;
  /** Unset: one that reads on the cell, or the chart's text colour with nothing painted. */
  textColor?: string;
  /** Its text's size in px; unset: the chart's small text size. */
  size?: number;
  /** Where across it the text is; default `'center'`. */
  align?: 'left' | 'center' | 'right';
  /** Where up and down it the text is; default `'middle'`. */
  verticalAlign?: 'top' | 'middle' | 'bottom';
  /** The face its text is written in; default the chart's. */
  font?: IndicatorTextFont;
  /** Its text in bold. */
  bold?: boolean;
  /** Its text in italics. */
  italic?: boolean;
  /** At least this wide, in percent of the pane; unset: as wide as its text. */
  width?: number;
  /** At least this high, in percent of the pane; unset: as high as its text. */
  height?: number;
  /** The columns it takes, with its own; default 1. What else is in them is not drawn. */
  columnSpan?: number;
  /** The rows it takes, with its own; default 1. What else is in them is not drawn. */
  rowSpan?: number;
}

/**
 * A table an indicator draws in a place of its pane, which the bars move
 * behind: what it has to say in figures. It keeps clear of the legend and of
 * other indicators' tables, and is made smaller, to half its size at the
 * least, where the pane has no room for it. Of one indicator's tables in one place, the last is shown.
 */
export interface IndicatorTableDrawing {
  kind: 'table';
  position: IndicatorTablePosition;
  columns: number;
  rows: number;
  cells: readonly IndicatorTableCell[];
  /** What it is painted, under its cells; unset: nothing. */
  background?: string;
  /** The line around it, `frameWidth` px wide; unset: none. */
  frameColor?: string;
  /** In px; default 1. */
  frameWidth?: number;
  /** The lines between its cells, `borderWidth` px wide; unset: none. */
  borderColor?: string;
  /** In px; default 1. */
  borderWidth?: number;
}

/**
 * A shape an indicator draws by itself over its pane: not a drawing of the
 * viewer's (none can pick, move or delete it, and no layout saves it), but
 * part of the indicator, shown and hidden with it.
 */
export type IndicatorDrawing =
  | IndicatorLabelDrawing
  | IndicatorLineDrawing
  | IndicatorBoxDrawing
  | IndicatorPolylineDrawing
  | IndicatorLineFillDrawing
  | IndicatorTableDrawing;

/** An indicator's values: by bar (`series`) and by bar time (`values`). */
export interface IndicatorOutput {
  /** Its value at each bar it has one for, by the bar's time. */
  values: Map<number, IndicatorValue>;
  /** Its value at bar `i` of the chart's bars, null before it has one. */
  series?: (IndicatorValue | null)[];
  /**
   * Its values past the last bar, the first a bar after it (a line drawn
   * some bars on): drawn in the empty slots there, and on the scale while
   * the last bar is in view. Not in the legend, the axis tags or an export,
   * which read the bars.
   */
  ahead?: readonly (IndicatorValue | null)[];
  /**
   * Colours its bars name by themselves, which no style lists: a plot's or a
   * fill's `paletteBy` field holds an index into these.
   */
  palette?: readonly string[];
  /**
   * The labels, lines, boxes and tables it draws by itself, in the order
   * drawn, over its plots (the space between two lines under the other
   * shapes, tables over them). Not on its scale: a shape far off the lines
   * may be off the pane.
   */
  drawings?: readonly IndicatorDrawing[];
  /**
   * True while its values are yet to come (from a worker, a server:
   * `IndicatorPlugin.connect`), as when the bars were first sent. An
   * indicator replaced by one whose output is pending
   * (`chart.replaceIndicator`) goes on being drawn till the output is in.
   */
  pending?: boolean;
  meta?: Record<string, unknown>;
}

export interface IndicatorValue {
  [key: string]: number | undefined;
}

export interface ResolvedIndicatorStyle {
  colors: string[];
  lineWidths: number[];
  opacity: number;
  plots?: Record<string, IndicatorPlotStyle>;
}

/**
 * Bars an indicator reads at an interval of its own: the chart's symbol, or
 * `symbol`, cut into `interval` (a lower one than the chart's, to read what
 * happens inside each of its bars).
 */
export interface IndicatorIntervalRead {
  interval: TimeFrame;
  /** Another symbol's bars; unset: the chart's own symbol. */
  symbol?: string;
}

/** What an indicator is given to compute with besides its bars and its config. */
export interface IndicatorComputeContext {
  /**
   * Another symbol's bars, as the app gave them (`chart.setSymbolSeries`),
   * for an indicator that names it (`symbolsOf`); undefined while they are
   * not there.
   */
  symbolSeries(symbol: string): DataSeries | undefined;
  /**
   * The bars of the chart's symbol, or of `symbol`, at `interval`, as the app
   * gave them (`chart.setIntervalSeries`), for an indicator that names them
   * (`intervalsOf`); undefined while they are not there.
   */
  intervalSeries?(interval: TimeFrame, symbol?: string): DataSeries | undefined;
}

export interface IndicatorPlugin {
  descriptor: IndicatorDescriptor;
  /** `context`: what the chart gives besides the bars, such as other symbols' bars (`symbolsOf`). */
  calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput;
  /**
   * Optional incremental recompute, used on live ticks and new bars instead
   * of re-running `calculate` over the whole history.
   *
   * `prev` is this plugin's own earlier output for a series whose bars
   * `[0, from)` are unchanged; bars at `from` and later changed or were
   * appended. Must yield the same values `calculate(data, config)` would
   * (up to floating-point rounding). May update and return `prev` in place.
   * Return `null` to fall back to a full `calculate`.
   */
  update?(
    data: DataSeries,
    config: IndicatorConfig,
    prev: IndicatorOutput,
    from: number,
    context?: IndicatorComputeContext,
  ): IndicatorOutput | null;
  /**
   * The other symbols an instance reads, for its inputs (`config.params`):
   * the chart asks its app for their bars (`symbolSeriesRequest`), gives
   * them to `calculate` (`context.symbolSeries`), and computes the instance
   * again when they come (`chart.setSymbolSeries`). Unset: none.
   */
  symbolsOf?(config: IndicatorConfig): readonly string[];
  /**
   * The bars at other intervals an instance reads, for its inputs: the chart
   * asks its app for them (`intervalSeriesRequest`), gives them to
   * `calculate` (`context.intervalSeries`), and computes the instance again
   * when they come (`chart.setIntervalSeries`). Unset: none.
   */
  intervalsOf?(config: IndicatorConfig): readonly IndicatorIntervalRead[];
  /**
   * How many bars before `from` an `update` may rewrite (a fractal is decided
   * by the bars after it). Default 0: only bars from `from` on change.
   * Indicators read from this one recompute from that far back.
   */
  revisesBefore?(config: IndicatorConfig): number;
  /**
   * Draws the instance. `context.theme` is the theme the chart draws with:
   * colours and a font for what the style doesn't give (a mark where a line
   * turns, a label).
   */
  render(
    ctx: CanvasRenderingContext2D,
    output: IndicatorOutput,
    viewport: ViewportState,
    style: ResolvedIndicatorStyle,
    context: IndicatorRenderContext,
  ): void;
  /**
   * For a plugin whose outputs come later than `calculate` returns (computed
   * in a worker, or on a server): called once for each chart it is
   * registered with. When an output is in, `host.recompute(config)` has that
   * chart calculate the instance again (its `calculate` then returns what
   * came) with the indicators that read it, and draw them. What it returns,
   * if a function, is called when the chart lets the plugin go: the chart is
   * destroyed, or another plugin has its id and nothing draws this one.
   */
  connect?(host: IndicatorPluginHost): (() => void) | void;
  /**
   * An instance is gone: removed, or its chart destroyed. A plugin that
   * keeps something an instance (a run in a worker) lets it go.
   */
  release?(config: IndicatorConfig): void;
}

/** A chart, as a plugin whose outputs come later sees it (`connect`). */
export interface IndicatorPluginHost {
  /**
   * Calculate again the instance `config` is the config of, and the
   * indicators that read it, and draw them. A config this chart holds no
   * instance with (another chart's, one removed) is passed over.
   */
  recompute(config: IndicatorConfig): void;
  /**
   * Alerts the instance `config` is the config of sends itself, in words of
   * its own (a script's `alert()`): the chart tells them with its
   * `indicatorAlert` event, one each. Only what live bars send: none for
   * the bars a chart loads. A config this chart holds no instance with is
   * passed over. Not there on a chart older than the plugin: call it as
   * `host.alert?.(…)`.
   */
  alert?(config: IndicatorConfig, alerts: readonly IndicatorAlert[]): void;
}

/** An alert an indicator sends itself (`IndicatorPluginHost.alert`). */
export interface IndicatorAlert {
  /** The time of the bar it is of, ms since the epoch. */
  time: number;
  /** Its words. */
  message: string;
  /** The name the indicator gives this alert among its own. */
  title?: string;
}

/** What an indicator's `render` is given besides its values: the chart's theme. */
export interface IndicatorRenderContext {
  theme: Theme;
  /**
   * The shape the chart draws its price bars in (`'candle'`, `'bar'`), which
   * a `barColor` plot paints over; unset in a pane, on the left scale, and
   * on chart types whose bars are not the data's.
   */
  barShape?: 'candle' | 'bar';
  /**
   * The part to draw, for an indicator with `kind: 'background'` plots:
   * `'background'` its backgrounds only, drawn behind the bars and the
   * pane's levels; `'front'` the rest. Unset: all of it. A plugin that draws
   * its own `render` and has background plots passes it on to `super.render`.
   */
  layer?: IndicatorLayer;
  /**
   * The boxes its labels keep clear of, in CSS px on the canvas, as
   * `viewport.chartRect`: on the price pane, the legend's rows and what is
   * stacked under them. Unset in a pane, and when there is nothing to keep
   * clear of.
   */
  keepOut?: readonly Rect[];
  /**
   * The labels moved under the legend so far in the frame, by every
   * indicator on the price pane: a label moved there goes under them, and
   * is added. Set with `keepOut`.
   */
  labelsUnder?: Rect[];
}

/**
 * A part of an indicator drawn on its own: its backgrounds behind the bars,
 * its `barColor` plots right over them (under every indicator's lines), or
 * the rest in front.
 */
export type IndicatorLayer = 'background' | 'bars' | 'front';

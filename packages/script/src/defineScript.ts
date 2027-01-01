import type { IndicatorCandleShape, IndicatorChartColors, IndicatorInputSpec, IndicatorMarkerShape, IndicatorSymbol, IndicatorVisibleRange } from '@tradecanvas/commons';
import type { ScriptArray, ScriptSeries, Var } from './state.js';
import type { DrawingLimits, ScriptDrawings } from './drawings.js';
import type { SecurityOptions, SecuritySetup } from './security.js';
import type { LowerOptions } from './securityLower.js';
import type { AlertHandle, AlertOptions } from './alerts.js';
import type { ScriptLogger } from './logs.js';
import type { LineStyle, TimeFrame } from '@tradecanvas/commons';

export type ScriptInputValue = number | string | boolean;

/** An input of a script: its default, and how the settings dialog shows it. */
export interface ScriptInput extends IndicatorInputSpec {
  default: ScriptInputValue;
}

export type ScriptInputs = Record<string, ScriptInput>;

/** The values of a script's inputs, by name. */
export type InputValues<I extends ScriptInputs> = {
  readonly [K in keyof I]: I[K]['default'] extends number ? number : I[K]['default'] extends boolean ? boolean : string;
};

/** The bar being run. */
export interface ScriptBar {
  /** Its place among the bars, from 0. */
  readonly index: number;
  /** Its time, ms since the epoch. */
  readonly time: number;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
  /**
   * The live bar: the last, run again on each tick until the next bar
   * comes. False on the bars that closed, the live one too when the next
   * bar comes: it is run once more as it closes.
   */
  readonly live: boolean;
  /**
   * The place of the last bar there is: of the bars loaded, the last of
   * them; of one that came after, its own. The bars before it are not run
   * again as new ones come, and are when the bars are loaded again (another
   * input, symbol or zone): what is drawn by it is drawn otherwise then. To
   * draw the last bars alone, use `last`.
   */
  readonly lastIndex: number;
  /** The time of the last bar there is (`lastIndex`'s), ms since the epoch. */
  readonly lastTime: number;
}

/** A price of the bars, read back from the bar being run. */
export interface PriceSeries {
  /** Its value `back` bars ago (0: this bar's); NaN before the first bar. */
  at(back?: number): number;
}

export interface ScriptPrices {
  readonly time: PriceSeries;
  readonly open: PriceSeries;
  readonly high: PriceSeries;
  readonly low: PriceSeries;
  readonly close: PriceSeries;
  readonly volume: PriceSeries;
}

/** How a plot is drawn: `'area'` a line with the space down to zero (or its `base`) shaded under it. */
export type ScriptPlotKind = 'line' | 'histogram' | 'dots' | 'step' | 'area';

/** Where what a bar sets is drawn. */
export interface ShiftOptions {
  /**
   * Drawn this many bars on (back, when negative) of the bar it is set on,
   * past the last bar too (a mark over or under a bar needs one, and is not
   * drawn there): a whole number, at most 500 either way. Its value at a bar,
   * in the legend and read by alerts and other indicators,
   * is then the one drawn there.
   */
  offset?: number;
  /** Only what the last so many bars set is drawn. Unset: every bar's. */
  last?: number;
}

export interface PlotOptions extends ShiftOptions {
  /** Its colour (`'#rrggbb'`, `'#rrggbbaa'`); unset: the theme's next series colour. */
  color?: string;
  kind?: ScriptPlotKind;
  /** Its line width in px. */
  width?: number;
  /**
   * For a `'histogram'` and an `'area'`: the value its columns grow from, up
   * or down, or its shade is drawn to; unset: zero. A histogram's pane keeps
   * it in view.
   */
  base?: number;
  /** For `'dots'`: a line through the dots too, broken where a bar has no value. */
  join?: boolean;
  /** A dotted line across the pane at its last value, in the colour it has there. */
  trackPrice?: boolean;
}

export interface PlotHandle {
  /** This bar's value, and a colour for this bar only; returns the value. */
  set(value: number, color?: string): number;
}

export interface CandleOptions extends ShiftOptions {
  /** Its colour, wick and body alike (`'#rrggbb'`, `'#rrggbbaa'`); unset: the theme's next series colour. */
  color?: string;
  /**
   * `'bar'` draws an OHLC bar on each bar in place of a candle: a line from
   * the low to the high, a tick to its left at the open and one to its
   * right at the close. Unset: `'candle'`.
   */
  shape?: IndicatorCandleShape;
  /** The colour of each candle's wick, over and under its body; unset: the candle's own colour. An OHLC bar has its one colour. */
  wickColor?: string;
  /** The colour of the border round each candle's body, a pixel wide; unset: none, the body is all in the candle's colour. */
  borderColor?: string;
}

export interface CandleHandle {
  /**
   * This bar's candle, and colours for this bar only: its body's, its
   * wick's and its border's, each over the candles' own. A body in a clear
   * colour (`'#00000000'`) with a border is a hollow candle. A bar where
   * any of the four is not a number has no candle.
   */
  set(open: number, high: number, low: number, close: number, color?: string, wickColor?: string, borderColor?: string): void;
}

/**
 * Where a mark goes: over or under its bar, at the top or the bottom of the
 * pane, or at a price the script gives it on each bar (`'value'`, the last
 * argument of its `.set()`). In a pane of its own, over the bar is the top
 * and under it the bottom, and the price is one on the pane's scale.
 */
export type ShapePosition = 'aboveBar' | 'belowBar' | 'top' | 'bottom' | 'value';

export interface ShapeOptions extends ShiftOptions {
  /** `'labelUp'` and `'labelDown'` are bubbles that hold its `text`. */
  shape?: IndicatorMarkerShape;
  /** Default under the bar. With `'value'`, each bar's `.set()` gives the price its mark stands at. */
  position?: ShapePosition;
  color?: string;
  /**
   * A character drawn as each mark in place of its shape, in the mark's
   * colour: a letter, a figure, a sign (a text of at most 32; of several
   * characters the first is drawn). `size` is then its height; unset: as
   * high as the chart's words.
   */
  char?: string;
  /** Words by each mark; `\n` starts a new row. */
  text?: string;
  /** Their colour; unset: the chart's text colour, or one that reads on a label. */
  textColor?: string;
  /**
   * How large each mark is, in px across (drawn from 2 to 40), until the
   * viewer sets a size of their own; unset: as wide as the bars allow. A
   * label with words is as large as its words.
   */
  size?: number;
}

export interface ShapeHandle {
  /**
   * Whether this bar is marked, a colour for this bar's mark only, and one
   * for its words only (over the shape's `textColor`, and for a shape with
   * a `text`: one without has no words); returns whether. Words with a
   * colour of their own are written by a mark that is not seen too: a
   * `'transparent'` mark leaves its words alone on the bar.
   *
   * `price` is where this bar's mark stands, for a shape at its value
   * (`position: 'value'`); a bar given none, or `NaN`, has no mark. A shape
   * placed by its bar or its pane takes no notice of it.
   */
  set(on: boolean, color?: string, textColor?: string, price?: number): boolean;
}

export interface ArrowOptions extends ShiftOptions {
  /** The colour of the arrows up (`'#rrggbb'`, `'#rrggbbaa'`); unset: green. */
  upColor?: string;
  /** The colour of the arrows down; unset: red. */
  downColor?: string;
  /** The shortest an arrow is drawn, in px from its tip to its tail (drawn from 2 to 200); unset: 5, or `maxLength` when that is less. */
  minLength?: number;
  /** How long the arrow of the largest value in view is, in px (to 200), no less than `minLength`; unset: 60. */
  maxLength?: number;
}

export interface ArrowHandle {
  /**
   * This bar's value, and a colour for this bar's arrow only; returns the
   * value. Over 0 it is an arrow up under the bar, under 0 an arrow down
   * over it; at 0, or where it is not a number, the bar has none.
   */
  set(value: number, color?: string): number;
}

export interface FillOptions {
  /** Its colour, for the bars given none; a colour with an alpha of its own (`'#3b82f633'`) is shaded at that alpha. Unset: the first plot's, faint. */
  color?: string;
  /**
   * Only the last so many bars are shaded, the stretch to each from the bar
   * before it (across gaps, from the last bar that has both plots): a whole
   * number, 0 for none. They are the bars its first plot is drawn on, when
   * that is moved on or back. Unset: every bar.
   */
  last?: number;
  /**
   * Shaded across the bars where one of its plots has no value, straight
   * from the last bar that has both to the next one that does, in that
   * bar's colour. Unset: it breaks there. From a view inside a gap, the
   * bar it starts on and the one it ends on are looked for 100,000 bars
   * each way.
   */
  acrossGaps?: boolean;
}

export interface FillHandle {
  /** This bar's colour (from the bar before to this one); unset: the fill's own. */
  set(color?: string): void;
  /**
   * This bar's stretch shaded from one colour to another, up and down:
   * `topColor` at the value `top`, `bottomColor` at the value `bottom`, and
   * each beyond its value, whichever of the two is the higher. The values
   * need not be the plots': a band may take the part of a wider gradient it
   * stands in. Over the bar's colour; a bar where either value is not a
   * number is shaded plain. Each bar's own gradient is a fill of its own on
   * the canvas: bars shaded alike, one after another, are one.
   */
  gradient(top: number, bottom: number, topColor: string, bottomColor: string): void;
}

export interface BackgroundOptions extends ShiftOptions {
  /** Its name, for the settings. */
  title?: string;
}

export interface BackgroundHandle {
  /** The colour behind this bar, the pane's whole height; unset: none. */
  set(color?: string): void;
}

export interface AlertConditionOptions {
  /** What the alert says when it fires, unless the viewer writes their own. */
  message?: string;
}

export interface AlertConditionHandle {
  /** Whether the condition holds on this bar; returns it. */
  set(on: boolean): boolean;
}

/**
 * Which bars are painted: `offset` bars on (back, when negative) of the bar
 * that says so, and only what the `last` so many bars say. A bar past the
 * last has no candle, and is not painted.
 */
export type BarColorOptions = ShiftOptions;

export interface BarColorHandle {
  /** The colour of this bar's candle (or OHLC bar); unset: the chart's own. */
  set(color?: string): void;
}

export interface HlineOptions {
  /** Drawn whole in it; unset: faint, in the axis colour. */
  color?: string;
  /** Default `'dashed'`. Without a colour, in the axis colour, faint. */
  lineStyle?: LineStyle;
  /** How wide it is drawn, in px (drawn from 1 to 10); default 1. */
  width?: number;
  /** Its name: not drawn, and not shown in the indicator settings yet. */
  title?: string;
}

/** The chart a script runs on. */
export interface ScriptChart {
  /** The exchange's IANA zone (`'Asia/Ho_Chi_Minh'`); `'UTC'` when the chart names none. */
  readonly timeZone: string;
  /**
   * The chart's interval (`'5m'`, `'1d'`), null when it is not known. Read
   * it in setup: the script is then run again when it changes. What a
   * script declares (its plots, inputs, levels) may not depend on it.
   */
  readonly interval: TimeFrame | null;
  /**
   * What is known of the chart's symbol (its ticker, its smallest step, its
   * currency), null when nothing is. Read it in setup, as the interval, and
   * the script is run again when it changes.
   */
  readonly symbol: Readonly<IndicatorSymbol> | null;
  /** When the trading day starts, in minutes after midnight in `timeZone` (1020 for a 17:00 open); 0 for midnight. */
  readonly dayStart: number;
  /**
   * The colours the chart is drawn in, its background and its text; null
   * when they are not known. Read it in setup: the script is run again when
   * the theme changes.
   */
  readonly colors: Readonly<IndicatorChartColors> | null;
  /**
   * The times of the first and the last bar in view; null when not known.
   * Read it in setup: the chart tells a script that reads it a moment after
   * the view stops moving, and runs it again.
   */
  readonly visibleRange: Readonly<IndicatorVisibleRange> | null;
}

/** What a script's setup is given to declare what it draws and keeps. */
export interface ScriptSetup<V> {
  readonly inputs: V;
  readonly chart: ScriptChart;
  /** The bars' prices, read back from the bar being run (`prices.close.at(1)`). */
  readonly prices: ScriptPrices;
  /** A value a bar drawn as a line, histogram, dots or steps. */
  plot(title: string, options?: PlotOptions): PlotHandle;
  /** A mark over or under the bars it is set on, at the top or the bottom of the pane, or at a price of its own. */
  shape(title: string, options?: ShapeOptions): ShapeHandle;
  /**
   * An arrow a bar as long as a value of the script's: up under the bar
   * where the value is over 0, down over it where it is under (a move, a
   * change in volume, a signal's strength). The longest among the bars in
   * view is `maxLength` long and the others in proportion, none under
   * `minLength`, so the lengths change as the view moves. In a pane of its
   * own the arrows up are at its bottom and those down at its top. The
   * chart lists them as two sets of marks, "<title> up" and "<title> down".
   */
  arrows(title: string, options?: ArrowOptions): ArrowHandle;
  /**
   * A candle a bar of four values of the script's own (Heikin-Ashi of the
   * prices in a pane, a spread's candles), its pane fitted to their highs and
   * lows. Its value, in the legend and read by alerts, is the close.
   */
  candles(title: string, options?: CandleOptions): CandleHandle;
  /** The area between two plots, in a colour a bar if need be. */
  fill(a: PlotHandle, b: PlotHandle, options?: FillOptions): FillHandle;
  /** A colour behind the bars it is set on, the pane's whole height. */
  bgcolor(options?: BackgroundOptions): BackgroundHandle;
  /**
   * The price bars painted in a colour a bar, for a script drawn over the
   * prices (`overlay: true`), on a chart of candles or OHLC bars (another
   * chart type, Renko or a line, shows them as they are). `offset` paints
   * the bar that many bars on or back of the one that says so, and `last`
   * only what the last so many bars say.
   */
  barcolor(options?: BarColorOptions): BarColorHandle;
  /**
   * A moment the script says, which a viewer can set an alert on: the
   * widget's alert form lists it as "<name>: <title>", and the alert fires
   * as it turns true. `.set(true)` on the bars it holds.
   */
  alertCondition(title: string, options?: AlertConditionOptions): AlertConditionHandle;
  /**
   * An alert the script sends itself, in words of its own for each
   * (`.send('RSI at 71.2')` on a bar): once a bar unless `frequency` says
   * `'close'` (only as the bar closes) or `'all'` (each tick that asks).
   * The bars loaded send none: an alert is of a tick, or of a bar that came
   * or closed, after them. A run tells them in its `alerts`
   * (`ScriptRun`), and a chart with its `indicatorAlert` event, which a
   * `ChartWidget` says in a toast.
   */
  alert(options?: AlertOptions): AlertHandle;
  /**
   * Lines for whoever writes the script: `log.info('rsi ' + value)`,
   * `log.warning(…)`, `log.error(…)`, on a bar or in the setup. A run keeps
   * each bar's lines as its last run said them (the live bar's are not
   * added to on each tick), those of a bar that threw too, and the latest
   * 1,000 in all: read them in its `logs` (`ScriptRun`), or on a chart in
   * the indicator's output, `meta.logs`. Nothing is drawn of them.
   */
  log: ScriptLogger;
  /**
   * Labels, lines and boxes the script draws on its bars (`label()`,
   * `line()`, `box()`, `polyline()` through many points, `fill()` between
   * two lines) and tables in a place of its pane (`table()`), each a handle
   * to change or take away later; past the limit of a kind, the oldest goes. Keep a handle across bars in
   * `state.var`: a plain variable is not put back on a tick, and may then
   * reach a shape made since in its place.
   */
  drawings(limits?: DrawingLimits): ScriptDrawings;
  /** Data the chart's bars do not hold as they are. */
  readonly request: {
    /**
     * A value of a higher interval of the same symbol (`'1h'` on a 5-minute
     * chart), a chart bar at a time: `setup` makes the sums of that
     * interval's bars and returns their value a bar. Each chart bar reads
     * the value of the last bar of the higher interval that closed before
     * its own (`{ atClose: true }`: or with its own); with `{ live: true }`,
     * the forming one's as it was then (it repaints). Neither reads a bar
     * after the chart's own. NaN before the first. Made in setup, called on
     * every bar.
     *
     * `{ symbol: 'ETHUSDT' }` reads another symbol instead: its bars as the
     * app gives them (`chart.setSymbolSeries`), cut into `interval`, or as
     * they come when it is null, read the same way by time; NaN on every bar
     * while they are not there. The chart asks for the symbols a setup
     * names (at most 40) and runs the script again when they come.
     */
    security<T = number>(interval: TimeFrame | null, setup: SecuritySetup<T>, options?: SecurityOptions): (bar: ScriptBar) => T | number;
    /**
     * Other symbols named as the script runs, not in setup (a list an input
     * gives, gone through on each bar): `read(bar, 'ETHUSDT')` is what
     * `security(interval, setup, { ...options, symbol: 'ETHUSDT' })` gives
     * on that bar, each symbol run with `setup`'s sums of its own. A symbol
     * first named on a later bar is read from its own first bar, and one not
     * named on some bars reads on from where it was. The run's `symbols`
     * lists each once named, with those of setup, at most 40 in all: the
     * chart asks for them once the script has run, and runs it again when
     * they come. NaN while a symbol's bars are not there, and for an empty
     * name. Made in setup, called on any bar.
     */
    bySymbol<T = number>(interval: TimeFrame | null, setup: SecuritySetup<T>, options?: SecurityOptions): (bar: ScriptBar, symbol: string) => T | number;
    /**
     * The values of a lower interval's bars inside each chart bar (`'1m'` on
     * a 15-minute chart: up to fifteen a bar), in time order: `setup` makes
     * the sums of those bars, run one after another, and returns their value
     * a bar. The bars are the app's (`chart.setIntervalSeries`; the chart
     * asks for those a setup names with `intervalSeriesRequest`, and a
     * `ChartWidget` fetches them from its adapter), of the chart's symbol, or
     * of `{ symbol }`. A chart bar of days or longer holds those of its day,
     * week or month; a bar with none inside it, or every bar while there are
     * none, an empty list. An interval higher than the chart's is an error.
     * At most 8 a script. Made in setup, called on any bar.
     */
    lower<T = number>(interval: TimeFrame, setup: SecuritySetup<T>, options?: LowerOptions): (bar: ScriptBar) => readonly T[];
  };
  /** A level drawn across the pane. */
  hline(price: number, options?: HlineOptions): void;
  /**
   * Count one step of a loop, on a bar: call it once each time round. Past
   * the run's `loopSteps` (a million unless set) the script stops at that
   * bar, so a loop that never ends is stopped. `loop(n)` counts `n` steps,
   * for work done at once: a list of `n` sorted or copied.
   */
  loop(steps?: number): void;
  readonly state: {
    /** A value kept from bar to bar: a number, a text, or a handle (a drawing's), put back as it was on a tick. */
    var<T>(init: T): Var<T>;
    /** A list of numbers kept from bar to bar. */
    array(): ScriptArray;
    /** A value a bar of the script's own, read back with `at(n)`. */
    series(): ScriptSeries;
  };
}

/** What a script's setup returns: what to do on each bar. */
export type OnBar = (bar: ScriptBar) => void;

export interface ScriptDefinition<I extends ScriptInputs> {
  /** Its id as an indicator: unique among the chart's indicators. */
  id: string;
  name: string;
  /** Its name in the legend; unset: its name. */
  shortName?: string;
  /** Drawn over the prices; unset: in a pane of its own. */
  overlay?: boolean;
  inputs?: I;
  /**
   * Run once, before the first bar: declares the plots, makes the `ta`
   * sums and the kept state, and returns what each bar runs.
   */
  setup(api: ScriptSetup<InputValues<I>>): OnBar;
}

/** A script, ready to run (`new ScriptRun`) or to draw (`scriptIndicator`). */
export interface Script<I extends ScriptInputs = ScriptInputs> extends Readonly<ScriptDefinition<I>> {
  readonly kind: 'script';
}

/** A script written bar by bar. */
export function defineScript<I extends ScriptInputs = Record<string, never>>(definition: ScriptDefinition<I>): Script<I> {
  if (typeof definition.id !== 'string' || definition.id.trim() === '') throw new Error('defineScript: a script needs an id');
  if (typeof definition.setup !== 'function') throw new Error(`defineScript('${definition.id}'): a script needs a setup function`);
  return Object.freeze({ ...definition, kind: 'script' as const });
}

/**
 * An input's value as a bar sees it: what was set when it is of the
 * default's type, else the default; a number within `min` and `max`, whole
 * for an `'int'`; a choice one of the `options`. The rules
 * `defineIndicator` reads its inputs by.
 */
export function inputValue(set: unknown, input: ScriptInput): ScriptInputValue {
  const fallback = input.default;
  if (typeof fallback === 'number') {
    const typed = typeof set === 'string' && set.trim() !== '' ? Number(set) : set;
    if (typeof typed !== 'number' || !Number.isFinite(typed)) return fallback;
    const value = input.kind === 'int' ? Math.floor(typed) : typed;
    return Math.min(input.max ?? Infinity, Math.max(input.min ?? -Infinity, value));
  }
  if (typeof set !== typeof fallback) return fallback;
  if (input.options && !input.options.some((option) => (typeof option === 'object' ? option.value : option) === set)) return fallback;
  return set as ScriptInputValue;
}

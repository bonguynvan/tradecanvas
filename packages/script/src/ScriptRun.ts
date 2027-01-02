import type { IndicatorChartColors, IndicatorIntervalRead, IndicatorSymbol, IndicatorVisibleRange, OHLCBar, TimeFrame } from '@tradecanvas/commons';
import { intervalReadKey } from '@tradecanvas/commons';
import { floatColumn, type Column } from './Column.js';
import { inputValue, type OnBar, type PriceSeries, type Script, type ScriptBar, type ScriptChart, type ScriptInputs, type ScriptPrices } from './defineScript.js';
import { Outputs, type ScriptDeclarations, type ScriptError, type ScriptOutput } from './outputs.js';
import { currentScope, inScope, type Scope } from './scope.js';
import { arrayOf, keep, seriesOf } from './state.js';
import { ScriptDrawings } from './drawings.js';
import { ScriptAlerts, type ScriptAlert } from './alerts.js';
import { ScriptLogs, type ScriptLog } from './logs.js';
import { securityOf } from './security.js';
import { symbolSecurityOf } from './securitySymbol.js';
import { lowerSecurityOf } from './securityLower.js';
import { lineOf } from './errorLine.js';
import { countSteps, limitsOf, ScriptLimitError, type ScriptLimits } from './limits.js';

const PRICES = ['time', 'open', 'high', 'low', 'close', 'volume'] as const;
type Price = (typeof PRICES)[number];

/** Where a run's days are counted, for a higher interval of days or longer. */
export interface ScriptRunOptions {
  /** The exchange's IANA zone (`'Asia/Ho_Chi_Minh'`); unset: UTC. */
  exchangeTimeZone?: string;
  /** Minutes after midnight the trading day starts at (a 17:00 open: 1020); unset: midnight. */
  sessionStart?: number;
  /** The chart's interval (`'5m'`), which the script may read, and which tells how far apart the bars are before two have come; unset: not known. */
  interval?: TimeFrame;
  /** What is known of the symbol, which the script may read; unset: nothing. */
  symbol?: IndicatorSymbol;
  /** The colours the chart is drawn in, which the script may read; unset: not known. */
  colors?: IndicatorChartColors;
  /** The times of the first and the last bar in view, which the script may read; unset: not known. */
  visibleRange?: IndicatorVisibleRange;
  /** How far the run may go: loop steps a bar, numbers a list, ms a run. */
  limits?: ScriptLimits;
  /**
   * Other symbols' bars, by symbol, for `request.security(…, { symbol })`:
   * the chart gives those of the symbols the script reads (`symbols`). One
   * not given reads NaN.
   */
  symbolSeries?: Readonly<Record<string, readonly OHLCBar[]>>;
  /**
   * Bars at other intervals, for `request.lower`, by their read's key
   * (`intervalReadKey(interval, symbol)`): the chart gives those the script
   * reads (`intervals`). One not given reads none.
   */
  intervalSeries?: Readonly<Record<string, readonly OHLCBar[]>>;
  /**
   * When each alert of a run before this one last sent (its
   * `alertsSentAt`): a run made again of the same script, for the bars
   * again, does not send once a bar twice for the live bar.
   */
  alertsSentAt?: readonly number[];
}

/** How many other symbols a script may read. */
export const MOST_SYMBOLS = 40;
/** A symbol's name past this many characters is no symbol's. */
export const MOST_SYMBOL_TEXT = 200;
/** What a symbol's name may not hold: a control character, or one that turns the direction of text. */
const NOT_IN_A_NAME = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/;

/** Whether `name` (trimmed) can name a symbol the chart asks its app for. */
export function isSymbolName(name: string): boolean {
  return name !== '' && name.length <= MOST_SYMBOL_TEXT && !NOT_IN_A_NAME.test(name);
}
/** How many lower intervals a script may read (`request.lower`), of any symbols. */
export const MOST_LOWER_READS = 8;

/** What `update` did with a bar: ran the live bar again, ran a new bar, or nothing (an older bar: load the bars again). */
export type UpdateKind = 'tick' | 'bar' | 'reload';

/**
 * A script run over bars. `load` runs every bar; the last one stays live:
 * `tick` runs it again from the state the bar before left, `next` closes it
 * and runs a new bar. A tick costs one bar, whatever the bars before.
 */
export class ScriptRun {
  private scope!: Scope;
  private outputs!: Outputs;
  private sent!: ScriptAlerts;
  /** The lines the script wrote. */
  private logged!: ScriptLogs;
  private onBar!: OnBar;
  private prices!: Record<Price, Column<Float64Array>>;
  private count = 0;
  private failures: ScriptError[] = [];
  /** The bar the script threw on, after which no bar runs; -1: none. */
  private haltedAt = -1;
  private declared!: ScriptDeclarations;
  /** Whether no bar has run since the setup: a load needs no setup of its own. */
  private fresh = false;

  /** What it draws, known from its setup. */
  get declarations(): ScriptDeclarations {
    return this.declared;
  }

  /** The bars loaded last, two at least once a second has come: what a higher interval reads the bars' clock and spacing from. */
  private loaded: readonly OHLCBar[] = [];
  private readonly limits: Readonly<Required<ScriptLimits>>;
  /** When the `load`, `tick` or `next` running began, by `performance.now()`. */
  private began = 0;
  private intervalRead = false;
  private symbolRead = false;
  private colorsRead = false;
  private rangeRead = false;
  /** The other symbols its setup reads (`request.security(…, { symbol })`). */
  private otherSymbols: string[] = [];
  /** The bars at lower intervals its setup reads (`request.lower`). */
  private lowerReads: IndicatorIntervalRead[] = [];
  /** Each lower read's way to take new bars, by its read's key: a setup may read one interval more than once. */
  private lowerFollows = new Map<string, ((bars: readonly OHLCBar[]) => boolean)[]>();
  /** The bars at lower intervals, by their read's key: those given, and those followed since. */
  private intervalBars: Readonly<Record<string, readonly OHLCBar[]>>;
  /** The place of the last bar there is, for the bar run. */
  private lastIndex = -1;
  /** Its time. */
  private lastTime = Number.NaN;

  constructor(
    private readonly script: Script<ScriptInputs>,
    private readonly params: Readonly<Record<string, unknown>> = {},
    private readonly options: ScriptRunOptions = {},
  ) {
    this.limits = limitsOf(options.limits);
    this.intervalBars = options.intervalSeries ?? {};
    this.start();
  }

  /** Where the script stopped, and why: none while it runs. */
  get errors(): readonly ScriptError[] {
    return this.failures;
  }

  /** How many bars it has run. */
  get length(): number {
    return this.count;
  }

  get output(): ScriptOutput {
    return this.outputs.output(this.count, this.failures);
  }

  /**
   * The alerts the script sent (`alert` in its setup) in the last `tick`,
   * `next` or `update`, in the order sent: read them after each. The bars
   * loaded send none.
   */
  get alerts(): readonly ScriptAlert[] {
    return this.sent.list;
  }

  /**
   * The time of the bar each alert last sent on, in the order the setup
   * declares them (NaN: not yet): what a run made in this one's place is
   * given as `alertsSentAt`.
   */
  get alertsSentAt(): readonly number[] {
    return this.sent.memory;
  }

  /**
   * The lines the script wrote (`log` in its setup), oldest first: each
   * bar's as its last run said them, the setup's before them, the latest
   * 1,000 of them. Those of a bar it stopped on are kept.
   */
  get logs(): readonly ScriptLog[] {
    return this.logged.list;
  }

  /** Run all of `bars` from the start; the last one stays live. */
  load(bars: readonly OHLCBar[]): void {
    this.loaded = bars;
    if (!this.fresh) this.start();
    this.fresh = false;
    this.clockIn();
    this.sent.begin(false);
    this.lastIndex = bars.length - 1;
    this.lastTime = bars.length > 0 ? bars[bars.length - 1].time : Number.NaN;
    for (let i = 0; i < bars.length; i++) {
      if (i === bars.length - 1) this.goLive();
      this.write(i, bars[i]);
      this.count = i + 1;
      this.runBar(i);
    }
  }

  /** The live bar as it now is: run it again from the state the bar before left. */
  tick(bar: OHLCBar): void {
    if (this.count === 0) return this.load([bar]);
    this.fresh = false;
    this.clockIn();
    this.sent.begin(true);
    const i = this.count - 1;
    this.write(i, bar);
    if (i === this.lastIndex) this.lastTime = bar.time;
    for (const unit of this.scope.units) unit.rollback();
    if (this.haltedAt === i) {
      this.haltedAt = -1;
      this.failures = this.failures.filter((error) => error.bar !== i);
    }
    this.runBar(i);
  }

  /**
   * Close the live bar, run once more as a closed one (`bar.live` false) so
   * a feed ends where loading its bars does, and run `bar` as the new live
   * one. A script that threw on the live bar stays stopped once it closes,
   * as on any closed bar: load the bars again to run it anew.
   */
  next(bar: OHLCBar): void {
    if (this.count === 0) return this.load([bar]);
    this.fresh = false;
    this.clockIn();
    this.sent.begin(true);
    // Loaded with one bar, which says nothing of how far apart they are: the second does, as the first closes.
    if (this.loaded.length < 2) this.loaded = [this.barAt(0), bar];
    this.closeLive();
    this.goLive();
    const i = this.count;
    this.lastIndex = i;
    this.lastTime = bar.time;
    this.write(i, bar);
    this.count = i + 1;
    this.runBar(i);
  }

  /** A bar from a feed: a tick when it has the live bar's time, a new bar when later. An earlier one is not run: load the bars again. */
  update(bar: OHLCBar): UpdateKind {
    if (this.count === 0) {
      this.load([bar]);
      return 'bar';
    }
    const live = this.prices.time.get(this.count - 1);
    if (bar.time === live) {
      this.tick(bar);
      return 'tick';
    }
    if (bar.time > live) {
      this.next(bar);
      return 'bar';
    }
    // No bar ran: what the update before sent is not this one's.
    this.sent.begin(false);
    return 'reload';
  }

  /** Begin again from no bars: a new setup, new state. */
  private start(): void {
    const scope: Scope = { units: [], live: false, bar: 0, clearers: [], limits: this.limits, steps: 0, breach: null };
    this.scope = scope;
    this.prices = Object.fromEntries(PRICES.map((p) => [p, floatColumn()])) as Record<Price, Column<Float64Array>>;
    this.outputs = new Outputs(scope);
    // Not there before the first setup, which knows what a run before this one sent; after, a new setup's alerts know when the last one's sent.
    const sentBefore = (this.sent as ScriptAlerts | undefined)?.memory ?? this.options.alertsSentAt;
    this.sent = new ScriptAlerts(scope, (bar) => this.prices.time.get(bar), sentBefore);
    const logged = new ScriptLogs(scope, (bar) => this.prices.time.get(bar));
    this.logged = logged;
    this.count = 0;
    this.failures = [];
    this.haltedAt = -1;
    this.otherSymbols = [];
    this.lowerReads = [];
    this.lowerFollows = new Map();
    const declared = this.script.inputs ?? {};
    const inputs = Object.fromEntries(Object.keys(declared).map((name) => [name, inputValue(this.params[name], declared[name])]));
    this.onBar = inScope(scope, () => this.script.setup({
      inputs: inputs as never,
      chart: this.chart(),
      prices: this.priceSeries(),
      plot: (title, options) => this.outputs.plot(title, options),
      // Work done at once (a list sorted, a text repeated) counts as the steps it takes.
      loop: (steps = 1) => countSteps(scope, steps > 1 ? Math.ceil(steps) : 1),
      shape: (title, options) => this.outputs.shape(title, options),
      arrows: (title, options) => this.outputs.arrows(title, options),
      candles: (title, options) => this.outputs.candles(title, options),
      fill: (a, b, options) => this.outputs.fill(a, b, options),
      bgcolor: (options) => this.outputs.bgcolor(options),
      barcolor: (options) => this.outputs.barcolor(options),
      alertCondition: (title, options) => this.outputs.alertCondition(title, options),
      alert: (options) => this.sent.declare(options),
      log: logged.logger,
      drawings: (limits) => this.outputs.addDrawings(new ScriptDrawings(currentScope('drawings'), limits)),
      request: {
        security: (interval, setup, options = {}) => {
          // Only in setup: its run belongs to the script.
          const context = this.securityContext(currentScope('request.security'));
          const symbol = typeof options.symbol === 'string' ? options.symbol.trim() : '';
          if (symbol === '') {
            if (interval === null) throw new Error('request.security names a higher interval, or another symbol ({ symbol })');
            return securityOf(context, interval, setup, options);
          }
          this.readSymbol(symbol, 'request.security');
          return symbolSecurityOf(context, symbol, this.options.symbolSeries?.[symbol], interval, setup, options);
        },
        bySymbol: (interval, setup, options = {}) => {
          const context = this.securityContext(currentScope('request.bySymbol'));
          // Each symbol's reader, made as it is first named: the run starts again, and these with it, when bars come.
          const readers = new Map<string, (bar: ScriptBar) => unknown>();
          const read = (bar: ScriptBar, named: string) => {
            const symbol = typeof named === 'string' ? named.trim() : '';
            if (symbol === '') return Number.NaN;
            let reader = readers.get(symbol);
            if (!reader) {
              // A name made of the bars or an input may be no name: said here, not sent to the app.
              if (!isSymbolName(symbol)) throw new Error(`request.bySymbol: ${JSON.stringify(symbol.slice(0, 40))} is no symbol's name: a text of 1 to ${MOST_SYMBOL_TEXT} characters, none of them a control character`);
              if (!this.otherSymbols.includes(symbol) && this.otherSymbols.length >= MOST_SYMBOLS) throw new Error(`request.bySymbol reads at most ${MOST_SYMBOLS} other symbols`);
              // Listed once its reader is made: one that could not be is not asked for.
              reader = symbolSecurityOf(context, symbol, this.options.symbolSeries?.[symbol], interval, setup, { ...options, symbol }, true);
              this.readSymbol(symbol, 'request.bySymbol');
              readers.set(symbol, reader);
            }
            return reader(bar);
          };
          return read as never;
        },
        lower: (interval, setup, options = {}) => {
          const scope = currentScope('request.lower');
          const symbol = typeof options.symbol === 'string' ? options.symbol.trim() : '';
          const label = symbol === '' ? `request.lower('${String(interval)}')` : `request.lower('${String(interval)}', '${symbol}')`;
          const read: IndicatorIntervalRead = symbol === '' ? { interval } : { interval, symbol };
          const key = intervalReadKey(interval, symbol);
          if (!this.lowerReads.some((known) => intervalReadKey(known.interval, known.symbol) === key)) {
            if (this.lowerReads.length >= MOST_LOWER_READS) throw new Error(`request.lower reads at most ${MOST_LOWER_READS} lower intervals`);
            this.lowerReads.push(read);
          }
          const context = this.securityContext(scope);
          const liveTime = () => (this.count > 0 ? this.prices.time.get(this.count - 1) : undefined);
          const lower = lowerSecurityOf({ ...context, liveTime }, label, this.intervalBars[key], interval, setup);
          this.lowerFollows.set(key, [...(this.lowerFollows.get(key) ?? []), lower.follow]);
          return lower.read;
        },
      },
      hline: (price, options) => this.outputs.hline(price, options),
      state: { var: keep, array: arrayOf, series: seriesOf },
    }));
    logged.run();
    this.outputs.close();
    if (typeof this.onBar !== 'function') throw new Error(`script '${this.script.id}': setup must return what each bar runs`);
    this.declared = this.outputs.declarations(this.script.overlay === true);
    this.fresh = true;
  }

  /** The chart as the script reads it, noting that the interval was. */
  private chart(): ScriptChart {
    const { exchangeTimeZone = 'UTC', interval = null, sessionStart = 0 } = this.options;
    const symbol = this.options.symbol ? Object.freeze({ ...this.options.symbol }) : null;
    const read = () => {
      this.intervalRead = true;
      return interval;
    };
    const readSymbol = () => {
      this.symbolRead = true;
      return symbol;
    };
    const colors = this.options.colors ? Object.freeze({ ...this.options.colors }) : null;
    const range = this.options.visibleRange ? Object.freeze({ ...this.options.visibleRange }) : null;
    const readColors = () => {
      this.colorsRead = true;
      return colors;
    };
    const readRange = () => {
      this.rangeRead = true;
      return range;
    };
    return Object.freeze({
      timeZone: exchangeTimeZone,
      dayStart: sessionStart,
      get interval() {
        return read();
      },
      get symbol() {
        return readSymbol();
      },
      get colors() {
        return readColors();
      },
      get visibleRange() {
        return readRange();
      },
    });
  }

  /** What a request of a higher interval or another symbol reads of the run: its bars, its options and limits. */
  private securityContext(scope: Scope) {
    return {
      timeline: () => this.loaded,
      barAt: (i: number) => this.barAt(i),
      ...this.options,
      limits: this.limits,
      onLimit: (error: ScriptLimitError) => {
        scope.breach ??= error;
      },
    };
  }

  /** Another symbol read: listed once, at most `MOST_SYMBOLS` of them. */
  private readSymbol(symbol: string, what: string): void {
    if (this.otherSymbols.includes(symbol)) return;
    if (this.otherSymbols.length >= MOST_SYMBOLS) throw new Error(`${what} reads at most ${MOST_SYMBOLS} other symbols`);
    this.otherSymbols.push(symbol);
  }

  /** The other symbols it reads (`request.security(…, { symbol })`, and `request.bySymbol` as it runs), in the order it asked for them. */
  get symbols(): readonly string[] {
    return this.otherSymbols;
  }

  /** The bars at lower intervals its setup reads (`request.lower`), in the order it asked for them. */
  get intervals(): readonly IndicatorIntervalRead[] {
    return this.lowerReads;
  }

  /** The bars it has run, as they last were: the live one with its latest values. */
  get bars(): OHLCBar[] {
    return Array.from({ length: this.count }, (_, i) => {
      const { time, open, high, low, close, volume } = this.barAt(i);
      return { time, open, high, low, close, volume };
    });
  }

  /**
   * The bars at lower intervals again, by their read's key, as the live bar
   * goes on: the bar of each still forming with new values, and bars after
   * it. The next `tick` or `next` reads them, and no bar before runs again.
   * `series` is every read's bars, as `intervalSeries` is: a read not given
   * has none. False when a bar it ran before changed, or bars went, or bars
   * changed or came in a chart bar before the live one: `load` the bars
   * again (`bars`), which reads these.
   */
  followIntervals(series: Readonly<Record<string, readonly OHLCBar[]>>): boolean {
    this.intervalBars = series;
    let followed = true;
    for (const [key, follows] of this.lowerFollows) {
      for (const follow of follows) followed = follow(series[key] ?? []) && followed;
    }
    // Taken back on the next load, which starts from the setup.
    if (!followed) this.fresh = false;
    return followed;
  }

  /** Whether the script has read the chart's symbol, as `readsInterval`. */
  get readsSymbol(): boolean {
    return this.symbolRead;
  }

  /** Whether the script has read the chart's interval: in its setup, for one that has run no bar. */
  get readsInterval(): boolean {
    return this.intervalRead;
  }

  /** Whether the script has read the chart's colours, as `readsInterval`. */
  get readsChartColors(): boolean {
    return this.colorsRead;
  }

  /** Whether the script has read the bars in view, as `readsInterval`. */
  get readsVisibleRange(): boolean {
    return this.rangeRead;
  }

  /** From here on the bar run is the live one: keep the state the bars before left. */
  private goLive(): void {
    for (const unit of this.scope.units) unit.commit();
    this.scope.live = true;
  }

  /** The live bar as it closed: run from the state the bar before left, as the closed bar it now is. */
  private closeLive(): void {
    // One it threw on stays as it stopped there.
    if (this.haltedAt >= 0) return;
    for (const unit of this.scope.units) unit.rollback();
    this.scope.live = false;
    this.runBar(this.count - 1);
  }

  private priceSeries(): ScriptPrices {
    const read = (price: Price): PriceSeries => ({
      // Never a bar ahead: a bar sees only itself and the bars before it.
      at: (back = 0) => (back >= 0 ? this.prices[price].get(this.scope.bar - Math.floor(back)) : Number.NaN),
    });
    return Object.fromEntries(PRICES.map((p) => [p, read(p)])) as unknown as ScriptPrices;
  }

  private write(i: number, bar: OHLCBar): void {
    const p = this.prices;
    p.time.set(i, bar.time);
    p.open.set(i, bar.open);
    p.high.set(i, bar.high);
    p.low.set(i, bar.low);
    p.close.set(i, bar.close);
    p.volume.set(i, bar.volume ?? 0);
  }

  /** Bar `i` as its prices now stand. */
  private barAt(i: number): ScriptBar {
    const p = this.prices;
    return {
      index: i,
      time: p.time.get(i),
      open: p.open.get(i),
      high: p.high.get(i),
      low: p.low.get(i),
      close: p.close.get(i),
      volume: p.volume.get(i),
      live: this.scope.live && i === this.count - 1,
      lastIndex: this.lastIndex,
      lastTime: this.lastTime,
    };
  }

  private runBar(i: number): void {
    const scope = this.scope;
    scope.bar = i;
    for (const clear of scope.clearers) clear(i);
    if (this.haltedAt >= 0) return;
    const bar = this.barAt(i);
    scope.steps = 0;
    scope.breach = null;
    let failure: unknown = null;
    try {
      // Not in the scope: a sum or a kept value made on a bar is refused, not made again each bar.
      this.onBar(bar);
    } catch (error) {
      failure = error;
    }
    // A limit stops the bar even when the script caught it; the run's time is read once the bar is done.
    failure = scope.breach ?? failure ?? this.sent.over ?? this.overTime();
    if (failure === null) return this.sent.keep();
    this.sent.drop();
    this.haltedAt = i;
    const limit = failure instanceof ScriptLimitError ? { limit: failure.limit } : {};
    this.failures.push({ bar: i, message: failure instanceof Error ? failure.message : String(failure), ...lineOf(failure), ...limit });
  }

  /** Start the clock of a `load`, `tick` or `next`, when the run has a time. */
  private clockIn(): void {
    if (Number.isFinite(this.limits.runMs)) this.began = performance.now();
  }

  /** The time gone past, once a bar is done; null while within it. */
  private overTime(): ScriptLimitError | null {
    const most = this.limits.runMs;
    if (!Number.isFinite(most) || performance.now() - this.began <= most) return null;
    return new ScriptLimitError('time', `a run takes at most ${most} ms; it was past that at this bar`);
  }
}

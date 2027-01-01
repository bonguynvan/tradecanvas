import type {
  DataSeries,
  IndicatorComputeContext,
  IndicatorConfig,
  IndicatorDescriptor,
  IndicatorFill,
  IndicatorIntervalRead,
  IndicatorLevelLook,
  IndicatorMarkerPosition,
  IndicatorOutput,
  IndicatorPlot,
  IndicatorPlugin,
  IndicatorPluginHost,
  OHLCBar,
  TimeFrame,
} from '@tradecanvas/commons';
import { fadeBy, intervalReadKey } from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/core';
import type { Script, ScriptInputs, ShapePosition } from './defineScript.js';
import type { LevelDeclaration, ScriptDeclarations } from './outputs.js';
import { limitsOf, type ScriptLimits } from './limits.js';
import { ScriptRun, type ScriptRunOptions } from './ScriptRun.js';
import { alertsToTell, marketKey, type ScriptAlert } from './alerts.js';
import { aheadOf, arrowKey, arrowMarkKeys, backgroundKey, barColorKey, candleFields, candleInkFields, candleKey, colorKey, conditionKey, fillColorKey, fillGradientKeys, fillKey, firstChanged, plotKey, pointAt, reachBack, shapeKey, textColorKey } from './points.js';

/** The colours of plots that name none, in order. */
const FALLBACK_COLORS = ['#2962ff', '#ff6d00', '#00bfa5', '#d500f9', '#ffd600', '#ef5350', '#26a69a', '#8d6e63'];

/** The colours of arrows that name none: up, and down. */
const ARROW_COLORS = { up: '#26a69a', down: '#ef5350' };

/** How faint a fill that names no colour is: its first plot's colour at this strength. */
const FILL_STRENGTH = 0.15;

/**
 * Where a script's mark goes on the chart: over and under a bar on the
 * prices; in a pane of its own, where a bar has no high or low on the
 * scale, the top and the bottom of the pane. A price of its own, or an edge
 * of the pane, is the same on either.
 */
function markPosition(position: ShapePosition, overlay: boolean): IndicatorMarkerPosition {
  if (overlay) return position;
  if (position === 'aboveBar') return 'top';
  return position === 'belowBar' ? 'bottom' : position;
}

/** Bars a run reads besides the chart's, by name: other symbols' by symbol, lower intervals' by their read's key. */
export type SeriesByName = Readonly<Record<string, readonly OHLCBar[]>>;

/**
 * A run's options for an instance: its limits, the exchange's clock its days
 * are counted on, and the other symbols' bars and lower intervals' it reads.
 */
export function runOptionsOf(config: IndicatorConfig, limits?: ScriptLimits, symbolSeries?: SeriesByName, intervalSeries?: SeriesByName): ScriptRunOptions {
  return {
    ...(limits ? { limits } : {}),
    ...(symbolSeries && Object.keys(symbolSeries).length > 0 ? { symbolSeries } : {}),
    ...(intervalSeries && Object.keys(intervalSeries).length > 0 ? { intervalSeries } : {}),
    ...(config.exchangeTimeZone ? { exchangeTimeZone: config.exchangeTimeZone } : {}),
    ...(config.sessionStart !== undefined ? { sessionStart: config.sessionStart } : {}),
    ...(config.interval !== undefined ? { interval: config.interval as TimeFrame } : {}),
    ...(config.symbol ? { symbol: config.symbol } : {}),
    ...(config.chartColors ? { colors: config.chartColors } : {}),
    ...(config.visibleRange ? { visibleRange: config.visibleRange } : {}),
  };
}

/** The inputs a run was made with, to tell whether a config asks for others. */
export function paramsKey(params: Readonly<Record<string, unknown>>): string {
  return JSON.stringify(Object.keys(params).sort().map((name) => [name, params[name]]));
}

/** The bars the chart gives of `symbols`, those it has. */
export function symbolSeriesOf(symbols: readonly string[], context: IndicatorComputeContext | undefined): Record<string, readonly OHLCBar[]> {
  const out: Record<string, readonly OHLCBar[]> = {};
  for (const symbol of symbols) {
    const bars = context?.symbolSeries(symbol);
    if (bars && bars.length > 0) out[symbol] = bars;
  }
  return out;
}

/** The bars the chart gives at the lower intervals `reads` names, those it has, by their read's key. */
export function intervalSeriesOf(reads: readonly IndicatorIntervalRead[], context: IndicatorComputeContext | undefined): Record<string, readonly OHLCBar[]> {
  const out: Record<string, readonly OHLCBar[]> = {};
  for (const { interval, symbol } of reads) {
    const bars = context?.intervalSeries?.(interval, symbol);
    if (bars && bars.length > 0) out[intervalReadKey(interval, symbol)] = bars;
  }
  return out;
}

/** Whether two sets of other symbols' bars are the same bars: the chart gives new ones as they change. */
export function sameSymbolSeries(a: Readonly<Record<string, readonly OHLCBar[]>>, b: Readonly<Record<string, readonly OHLCBar[]>>): boolean {
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => a[name] === b[name]);
}

/** What a run is made for besides its inputs, of what it reads: another of either is a run of its own. */
export function chartKey(descriptor: IndicatorDescriptor, config: IndicatorConfig): string {
  const colors = descriptor.readsChartColors && config.chartColors ? `${config.chartColors.background},${config.chartColors.foreground}` : '';
  const range = descriptor.readsVisibleRange && config.visibleRange ? `${config.visibleRange.from},${config.visibleRange.to}` : '';
  return `${descriptor.readsInterval ? config.interval ?? '' : ''}|${descriptor.readsSymbol && config.symbol ? JSON.stringify(config.symbol) : ''}|${colors}|${range}`;
}

/** What the chart draws of a script: its plots, marks, backgrounds and fills, and the colours they start in. */
function drawingOf(declared: ScriptDeclarations): Pick<IndicatorDescriptor, 'plots' | 'fills'> & { colors: string[] } {
  const colors: string[] = [];
  let fallback = 0;
  const colorIndex = (color: string | undefined) => {
    colors.push(color ?? FALLBACK_COLORS[fallback++ % FALLBACK_COLORS.length]);
    return colors.length - 1;
  };
  const lines: IndicatorPlot[] = declared.plots.map((plot, i) => ({
    key: plotKey(i),
    title: plot.title,
    color: colorIndex(plot.color),
    paletteBy: colorKey(plotKey(i)),
    ...(plot.kind !== 'line' ? { kind: plot.kind } : {}),
    ...(plot.width !== undefined ? { width: plot.width } : {}),
    ...(plot.base !== undefined ? { base: plot.base } : {}),
    ...(plot.join ? { join: true } : {}),
    ...(plot.trackPrice ? { trackPrice: true } : {}),
  }));
  const marks: IndicatorPlot[] = declared.shapes.map((shape, i) => ({
    key: shapeKey(i),
    title: shape.title,
    color: colorIndex(shape.color),
    kind: 'markers',
    shape: shape.shape,
    position: markPosition(shape.position, declared.overlay),
    paletteBy: colorKey(shapeKey(i)),
    // Only a mark with words has a colour for them.
    ...(shape.text !== undefined ? { textPaletteBy: textColorKey(shapeKey(i)) } : {}),
    ...(shape.char !== undefined ? { char: shape.char } : {}),
    ...(shape.text !== undefined ? { text: shape.text } : {}),
    ...(shape.textColor !== undefined ? { textColor: shape.textColor } : {}),
    ...(shape.size !== undefined ? { size: shape.size } : {}),
  }));
  // Two sets of marks an `arrows()`, on one scale: both read their lengths from its values.
  const arrows: IndicatorPlot[] = declared.arrows.flatMap((arrow, i) => {
    const keys = arrowMarkKeys(i);
    const shared = {
      kind: 'markers',
      paletteBy: colorKey(arrowKey(i)),
      length: {
        by: arrowKey(i),
        ...(arrow.minLength !== undefined ? { min: arrow.minLength } : {}),
        ...(arrow.maxLength !== undefined ? { max: arrow.maxLength } : {}),
      },
    } as const;
    return [
      { key: keys.up, title: `${arrow.title} up`, color: colorIndex(arrow.upColor ?? ARROW_COLORS.up), shape: 'arrowUp', position: markPosition('belowBar', declared.overlay), ...shared },
      { key: keys.down, title: `${arrow.title} down`, color: colorIndex(arrow.downColor ?? ARROW_COLORS.down), shape: 'arrowDown', position: markPosition('aboveBar', declared.overlay), ...shared },
    ];
  });
  const candles: IndicatorPlot[] = declared.candles.map((candle, i) => ({
    key: candleKey(i),
    title: candle.title,
    color: colorIndex(candle.color),
    kind: 'candles',
    // An OHLC bar has no wick or border apart from itself.
    candle: candle.shape === 'bar' ? candleFields(i) : { ...candleFields(i), ...candleInkFields(i) },
    ...(candle.shape !== undefined ? { candleShape: candle.shape } : {}),
    paletteBy: colorKey(candleKey(i)),
  }));
  // Drawn behind everything in a pass of their own, so last in the list: the lines keep their places for widths. A bar without a colour has no background.
  const backgrounds: IndicatorPlot[] = declared.backgrounds.map((background, i) => ({
    key: backgroundKey(i),
    title: background.title,
    color: colorIndex(undefined),
    kind: 'background',
    paletteBy: colorKey(backgroundKey(i)),
    // Its colours carry their own strength, as a script gives them.
    opacity: 1,
  }));
  const fills: IndicatorFill[] = declared.fills.map((fill, i) => {
    const first = colors[lines[fill.between[0]].color];
    return {
      between: [plotKey(fill.between[0]), plotKey(fill.between[1])],
      color: colorIndex(fill.color ?? fadeBy(first, FILL_STRENGTH)),
      paletteBy: fillColorKey(i),
      // Shaded so on the bars that ask (`.gradient()`), which may be none.
      gradient: fillGradientKeys(i),
      // Its colours carry their own strength.
      opacity: 1,
      ...(fill.last !== undefined ? { where: fillKey(i) } : {}),
      ...(fill.acrossGaps ? { acrossGaps: true } : {}),
    };
  });
  // Bars painted: a bar without a colour keeps the chart's own.
  const barColors: IndicatorPlot[] = Array.from({ length: declared.barColors }, (_, i) => ({
    key: barColorKey(i),
    title: 'Bars',
    color: colorIndex(undefined),
    kind: 'barColor',
    paletteBy: colorKey(barColorKey(i)),
  }));
  return { plots: [...lines, ...candles, ...marks, ...arrows, ...backgrounds, ...barColors], fills, colors };
}

/** The indicator a script is to the chart: its id, inputs, plots, fills and levels, known from its setup. */
export function describeScript(script: Script<ScriptInputs>): IndicatorDescriptor {
  const run = new ScriptRun(script);
  const declared = run.declarations;
  const { plots, fills, colors } = drawingOf(declared);
  const inputs = script.inputs ?? {};
  const names = Object.keys(inputs);
  return {
    id: script.id,
    name: script.name,
    placement: declared.overlay ? 'overlay' : 'panel',
    defaultConfig: Object.fromEntries(names.map((name) => [name, inputs[name].default])),
    plots,
    ...(fills && fills.length > 0 ? { fills } : {}),
    ...(script.shortName !== undefined ? { shortName: script.shortName } : {}),
    ...(declared.levels.length > 0 ? { levels: declared.levels.map((level) => level.price) } : {}),
    ...levelLooksOf(declared.levels),
    ...(names.length > 0 ? { inputs: Object.fromEntries(names.map((name) => { const { default: _start, ...spec } = inputs[name]; return [name, spec]; })) } : {}),
    ...(colors.length > 0 ? { defaultStyle: { colors } } : {}),
    ...(declared.alertConditions.length > 0
      ? { alertConditions: declared.alertConditions.map((condition, i) => ({ key: conditionKey(i), ...condition })) }
      : {}),
    // A higher interval of days is cut on the exchange's clock: a new zone or day start runs it again.
    readsExchangeTimeZone: true,
    ...(run.readsInterval ? { readsInterval: true } : {}),
    ...(run.readsSymbol ? { readsSymbol: true } : {}),
    ...(run.readsChartColors ? { readsChartColors: true } : {}),
    ...(run.readsVisibleRange ? { readsVisibleRange: true } : {}),
  };
}

/** The other symbols and lower intervals a run reads. */
interface ScriptReads {
  symbols: readonly string[];
  intervals: readonly IndicatorIntervalRead[];
}

/** How many inputs' sets of other symbols an indicator keeps: a set is run again from its setup past it. */
const MOST_SYMBOL_SETS = 32;

/**
 * How many times a calculation runs again for symbols the script named as
 * it ran whose bars the chart already holds: each run may name more.
 */
const MOST_NAMING_ROUNDS = 4;

class ScriptIndicator extends IndicatorBase {
  readonly descriptor: IndicatorDescriptor;
  private readonly runs = new WeakMap<IndicatorOutput, { run: ScriptRun; params: string; chart: string; others: SeriesByName; lower: SeriesByName }>();
  /** The other symbols and lower intervals the script reads, by its inputs and what it reads of the chart. */
  private readonly readSets = new Map<string, ScriptReads>();
  /** How far back an instance's bars change what is drawn: its inputs may move its plots. */
  private readonly reaches = new WeakMap<IndicatorConfig, number>();
  /** The charts it is on, which take the alerts its scripts send. */
  private readonly hosts = new Set<IndicatorPluginHost>();
  /** When each alert of an instance last sent: its next run, made when the chart calculates it again, sends none of them twice for the live bar. */
  private readonly sentAt = new WeakMap<IndicatorConfig, { market: string; at: readonly number[] }>();

  constructor(
    private readonly script: Script<ScriptInputs>,
    private readonly options: ScriptIndicatorOptions = {},
  ) {
    super();
    this.descriptor = describeScript(script);
  }

  /** A chart it is registered with: told the alerts its scripts send, till it lets the plugin go. */
  connect(host: IndicatorPluginHost): () => void {
    this.hosts.add(host);
    return () => {
      this.hosts.delete(host);
    };
  }

  /** The alerts an instance's bars sent, told to the charts: the one that holds the instance takes them. */
  private tell(config: IndicatorConfig, run: ScriptRun, sent: readonly ScriptAlert[], bars: number): void {
    if (sent.length === 0) return;
    this.sentAt.set(config, { market: marketKey(config), at: run.alertsSentAt });
    const alerts = alertsToTell(sent, bars);
    if (alerts.length === 0) return;
    for (const host of this.hosts) host.alert?.(config, alerts);
  }

  /** When the instance's alerts last sent, for a run made in its last one's place: none once it is on another symbol or interval. */
  private sentBefore(config: IndicatorConfig): readonly number[] | undefined {
    const kept = this.sentAt.get(config);
    return kept && kept.market === marketKey(config) ? kept.at : undefined;
  }

  /** The other symbols its setup reads for these inputs (`request.security(…, { symbol })`). */
  symbolsOf(config: IndicatorConfig): readonly string[] {
    return this.readsOf(config).symbols;
  }

  /** The lower intervals its setup reads for these inputs (`request.lower`). */
  intervalsOf(config: IndicatorConfig): readonly IndicatorIntervalRead[] {
    return this.readsOf(config).intervals;
  }

  private readsOf(config: IndicatorConfig): ScriptReads {
    const key = this.readsKey(config);
    const known = this.readSets.get(key);
    if (known) return known;
    let reads: ScriptReads = { symbols: [], intervals: [] };
    try {
      const run = new ScriptRun(this.script, config.params, runOptionsOf(config, this.options.limits));
      reads = { symbols: run.symbols, intervals: run.intervals };
    } catch {
      // A setup that throws reads nothing: its run says why where it is drawn.
    }
    if (this.readSets.size >= MOST_SYMBOL_SETS) this.readSets.clear();
    this.readSets.set(key, reads);
    return reads;
  }

  private readsKey(config: IndicatorConfig): string {
    return `${paramsKey(config.params)}|${chartKey(this.descriptor, config)}`;
  }

  /** The symbols a run named as it ran (`request.bySymbol`), kept with its setup's for these inputs: the chart asks for them. */
  private learn(config: IndicatorConfig, run: ScriptRun): void {
    const reads = this.readsOf(config);
    if (run.symbols.every((symbol) => reads.symbols.includes(symbol))) return;
    this.readSets.set(this.readsKey(config), { ...reads, symbols: [...new Set([...reads.symbols, ...run.symbols])] });
  }

  /** A run of these inputs loaded with the bars: again, while it names symbols whose bars the chart holds and it was not given. */
  private runOn(data: DataSeries, config: IndicatorConfig, context: IndicatorComputeContext | undefined) {
    let others = symbolSeriesOf(this.symbolsOf(config), context);
    const lower = intervalSeriesOf(this.intervalsOf(config), context);
    for (let round = 0; ; round++) {
      const sentAt = this.sentBefore(config);
      const run = new ScriptRun(this.script, config.params, { ...runOptionsOf(config, this.options.limits, others, lower), ...(sentAt ? { alertsSentAt: sentAt } : {}) });
      run.load(data);
      this.learn(config, run);
      const named = symbolSeriesOf(run.symbols, context);
      if (round + 1 >= MOST_NAMING_ROUNDS || Object.keys(named).every((symbol) => symbol in others)) return { run, others, lower };
      others = named;
    }
  }

  calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
    // Days counted on the exchange's clock, from its trading day's start: a daily interval's bars as the chart's.
    const { run, others, lower } = this.runOn(data, config, context);
    const output: IndicatorOutput = { values: new IndicatorValueMap(), series: new Array(data.length).fill(null), meta: {} };
    this.writeFrom(output, data, run, 0);
    this.runs.set(output, { run, params: paramsKey(config.params), chart: chartKey(this.descriptor, config), others, lower });
    this.reaches.set(config, reachBack(run.declarations));
    return output;
  }

  /** Runs the live bar again on a tick, and new bars as they come; older bars changed, or other inputs, ask for a full calculate. */
  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number, context?: IndicatorComputeContext): IndicatorOutput | null {
    const entry = this.runs.get(prev);
    // A run was made on an interval and a symbol: another is a run of its own.
    const moved = entry?.chart !== chartKey(this.descriptor, config);
    if (!entry || moved || entry.params !== paramsKey(config.params) || !this.canResume(data, prev, from)) return null;
    // Other symbols' bars changed: their bars are read whole, so the run starts again.
    if (!sameSymbolSeries(entry.others, symbolSeriesOf(entry.run.symbols, context))) return null;
    const { run } = entry;
    // Lower intervals' bars that went on as the live bar did are run from where they changed; others start it again.
    const lower = intervalSeriesOf(run.intervals, context);
    if (!sameSymbolSeries(entry.lower, lower)) {
      if (!run.followIntervals(lower)) return null;
      this.runs.set(prev, { ...entry, lower });
    }
    if (from < run.length - 1 || data.length < run.length) return null;
    const before = run.length;
    // A run holds only what its last tick or bar sent: those of each are kept as they go.
    const sent: ScriptAlert[] = [];
    for (let i = from; i < data.length; i++) {
      if (i === run.length - 1) run.tick(data[i]);
      else run.next(data[i]);
      sent.push(...run.alerts);
    }
    // Told whatever comes of the run next: the bars that sent them were live. A tick the chart
    // calculates the script again on (another symbol's bars came with it) runs as bars loaded, and sends none.
    this.tell(config, run, sent, data.length);
    // A symbol first named on these bars: the chart asks for it, and runs the script again when it comes.
    this.learn(config, run);
    // One whose bars the chart holds already: the run is made again with them, not drawn without them.
    if (!sameSymbolSeries(entry.others, symbolSeriesOf(run.symbols, context))) {
      this.runs.delete(prev);
      return null;
    }
    prev.series!.length = data.length;
    // The live bar before a new one ran again as it closed.
    this.writeFrom(prev, data, run, firstChanged(run.output, Math.max(0, from - 1), before));
    return prev;
  }

  /** The bar before a new one runs again as it closes, and may read otherwise then (`bar.live`); plots drawn back change further back. */
  revisesBefore(config: IndicatorConfig): number {
    return this.reaches.get(config) ?? 1;
  }

  private writeFrom(out: IndicatorOutput, data: DataSeries, run: ScriptRun, from: number): void {
    const output = run.output;
    // The colours its bars named, which no style lists; they only grow.
    out.palette = output.palette;
    // Its labels, lines and boxes, drawn by the chart over its plots.
    out.drawings = output.drawings;
    const ahead = aheadOf(output);
    if (ahead) out.ahead = ahead;
    // Where it stopped and why: its lines end there, and an app can show it.
    // What it wrote for whoever is writing it (`log`): an editor shows the lines; the chart draws none.
    out.meta = { ...out.meta, errors: output.errors, logs: run.logs };
    for (let i = from; i < data.length; i++) this.writePoint(out, data, i, pointAt(output, i));
  }
}

/** The hlines given a colour, a dash, a width or a name, as the pane's level looks. */
function levelLooksOf(levels: readonly LevelDeclaration[]): { levelLooks?: IndicatorLevelLook[] } {
  const looks = levels
    .filter((level) => level.color !== undefined || level.lineStyle !== undefined || level.width !== undefined || level.title !== undefined)
    .map(({ price, color, lineStyle, width, title }) => ({
      price,
      ...(color !== undefined ? { color } : {}),
      ...(lineStyle !== undefined ? { lineStyle } : {}),
      ...(width !== undefined ? { width } : {}),
      ...(title !== undefined ? { title } : {}),
    }));
  return looks.length > 0 ? { levelLooks: looks } : {};
}

/** How a script is run as an indicator. */
export interface ScriptIndicatorOptions {
  /** How far each run may go: loop steps a bar, numbers a list, ms a run. */
  limits?: ScriptLimits;
}

/**
 * A script as an indicator the chart draws: register it
 * (`chart.registerIndicator(scriptIndicator(script))`) and add it by its id.
 * Its plots are its lines under the keys `p0`, `p1`…, its candles `k0`… (the
 * close; `k0o`, `k0h`, `k0l` the rest), its marks `s0`, `s1`…,
 * its backgrounds `bg0`…, its levels the pane's. A colour a bar is an index
 * into the output's `palette` (`p0c`, `bg0c`, `f0c` for a fill). A tick
 * runs only the live bar again.
 */
export function scriptIndicator(script: Script<ScriptInputs>, options: ScriptIndicatorOptions = {}): IndicatorPlugin {
  // A bad limit is refused here, as the indicator is made, not on its first run.
  if (options.limits) limitsOf(options.limits);
  return new ScriptIndicator(script, options);
}

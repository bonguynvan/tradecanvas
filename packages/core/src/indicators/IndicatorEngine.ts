import type {
  IndicatorComputeContext,
  IndicatorIntervalRead,
  TimeFrame,
  IndicatorLevelLook,
  IndicatorLayer,
  IndicatorRenderContext,
  IndicatorPlugin,
  IndicatorAlert,
  IndicatorConfig,
  IndicatorOutput,
  IndicatorSymbol,
  IndicatorChartColors,
  IndicatorVisibleRange,
  IndicatorDescriptor,
  ResolvedIndicatorStyle,
  IndicatorStyleConfig,
  IndicatorPlotStyle,
  IndicatorIntervals,
  DataSeries,
  ViewportState,
  OverlayScale,
  Theme,
  Rect,
} from '@tradecanvas/commons';
import { DARK_THEME, indicatorSource, intervalReadKey, isUtcTimeZone, isValidTimeZone } from '@tradecanvas/commons';
import { colorsInPane, freeColor, isShown, latestValues, overlayLatestValues, overlayPriceRange, paneRange, paneValuesAt } from './instanceReads.js';
import { alignOutput, emptyOutput, inputSource, lineSourceBars, priceSourceBars, sourceParam } from './sources.js';
import { cleanIntervals, shownOnInterval } from './intervals.js';
import { copyIntervals, copyPlots, isSeriesPalette, paletteFrom } from './palette.js';
import { BUILT_IN_PLUGINS } from './builtIns.js';
import { BuiltInStandIn, loadBuiltIn, loadedBuiltIn } from './builtInOnDemand.js';
import { hasBackground, hasBarColors } from './plots.js';
import { hasTables, renderIndicatorTables } from './indicatorTables.js';
import type { BarShape } from './barPaint.js';
import { applyThemeLook, descriptorLook, followLook, ownStyle, type ThemeLook, type ThemeLookKey } from './themeStyle.js';
import { SYMBOL_INDICATOR_IDS } from './symbols/symbolIndicators.js';
import type { IndicatorWorkerClient } from './worker/IndicatorWorkerPool.js';
import { IndicatorWorkerBridge } from './worker/IndicatorWorkerBridge.js';
import type { IndicatorWorkerOptions } from './worker/IndicatorWorkerBridge.js';
import type { ActiveIndicatorInfo, IndicatorInstance, IndicatorReplaced } from './indicatorInstance.js';
import { DEFAULT_LINE_WIDTHS, DEFAULT_OPACITY, fittingParams, heirOf, keptParams, keptStyle, lineHeirs, lostLines, type LineHeirs } from './replacement.js';

export type { ActiveIndicatorInfo, IndicatorReplaced } from './indicatorInstance.js';

/** Minutes in a day: a trading day's start is a minute after midnight and before the next. */
const MINUTES_A_DAY = 1440;
/** How long a built-in whose code could not load waits before it is asked for again: not at every tick. */
const BUILT_IN_RETRY_MS = 30_000;
export type { IndicatorWorkerOptions } from './worker/IndicatorWorkerBridge.js';

let nextId = 1;

/** Whether an output is one its plugin says is yet to come, and can say is in. */
function isPending({ output, plugin }: IndicatorInstance): boolean {
  return output?.pending === true && plugin.connect !== undefined;
}

/** Whether a plugin's values move with the exchange's zone: it says so, or it is the host's and says nothing. */
function readsZone(plugin: IndicatorPlugin): boolean {
  return plugin.descriptor.readsExchangeTimeZone ?? !(BUILT_IN_PLUGINS.has(plugin) || plugin instanceof BuiltInStandIn);
}

/** What a frame's price-pane labels share: the legend's boxes they keep clear of, and the labels moved under them. */
interface SharedKeepOut {
  keepOut: readonly Rect[];
  labelsUnder: Rect[];
}

/**
 * A computation waiting for the next read: every instance from bar `from` on
 * (Infinity: none of them), and the ones in `full` from the start.
 */
interface PendingComputation {
  /** The series, or what makes it (`deferRecalculateAll`). */
  data: DataSeries | (() => DataSeries);
  from: number;
  full: Set<string>;
}

export class IndicatorEngine {
  private registry = new Map<string, IndicatorPlugin>();
  private instances = new Map<string, IndicatorInstance>();
  /** The style each kind of indicator starts with, by id (`setStyleDefaults`). */
  private styleDefaults = new Map<string, IndicatorStyleConfig>();
  /** The theme the chart draws with: what `render` is given, and what a descriptor's `defaultStyle` is read for. */
  private theme: Theme = DARK_THEME;
  /** The price bars' shape, for a `barColor` plot to paint over (candles until told). */
  private barShape: BarShape | null = 'candle';
  /** What is drawn over the price pane's corners by others: its tables keep clear of it. */
  private keepOut: (() => readonly Rect[]) | null = null;
  /** Instances in computing order (each after the indicators it reads); null = recompute. */
  private order: IndicatorInstance[] | null = null;
  /** A recalculation waiting for the next read (`deferRecalculateFrom`, a change of zone). */
  private pending: PendingComputation | null = null;
  /** The chart's interval, which the instances' `intervals` are read against (null: not known). */
  private timeframe: string | null = null;
  /** The exchange's zone, given to every instance as `config.exchangeTimeZone` (null: UTC's days). */
  private exchangeTimeZone: string | null = null;
  /** Where other symbols' bars are read from, for the indicators that name them (`symbolsOf`). */
  private symbolSource: ((symbol: string) => DataSeries | undefined) | null = null;
  /** Where bars at other intervals are read from, for the indicators that name them (`intervalsOf`). */
  private intervalSource: ((interval: TimeFrame, symbol?: string) => DataSeries | undefined) | null = null;
  /** What every computation is given besides its bars. */
  private readonly computeContext: IndicatorComputeContext = {
    symbolSeries: (symbol) => this.symbolSource?.(symbol.trim()),
    intervalSeries: (interval, symbol) => this.intervalSource?.(interval, symbol?.trim() || undefined),
  };
  /** When the trading day starts, given to every instance as `config.sessionStart` (null: midnight). */
  private sessionStart: number | null = null;
  /** The chart's symbol, given to every instance as `config.symbol` (null: not known). */
  private symbol: IndicatorSymbol | null = null;
  /** The chart's colours, given to every instance as `config.chartColors` (null: not known). */
  private chartColors: IndicatorChartColors | null = null;
  /** The bars in view, given to every instance as `config.visibleRange` (null: not known). */
  private visibleRange: IndicatorVisibleRange | null = null;
  /** Whether the bars drawn carry times of their own: not Renko bricks, Kagi lines and the like. */
  private barsTimed = true;
  /** The plugins connected, with what each returned to be let go with (`IndicatorPlugin.connect`). */
  private connected = new Map<IndicatorPlugin, (() => void) | null>();
  /** The indicators whose plugin was replaced: inputs kept from before may not fit the one there is now. */
  private replacedIds = new Set<string>();
  /** Who computes an instance again when its output comes in later. */
  private recomputeHandler: ((instanceId: string) => void) | null = null;
  private alertHandler: ((instanceId: string, alerts: readonly IndicatorAlert[]) => void) | null = null;
  /** The full recomputes sent to the indicator worker (`useWorker`), and their replies. */
  private worker = new IndicatorWorkerBridge({
    instance: (id) => this.instances.get(id),
    ordered: () => this.ordered(),
    dependents: (id) => this.getDependents(id),
    compute: (instance, data, from, here) => this.compute(instance, data, from, here),
    runPending: () => this.runPending(),
  });

  /**
   * Send full recomputes of built-in indicators over at least `minBars` bars
   * to `client`'s worker; null: compute everything on this thread again.
   * While one runs, the instance is drawn with its last output; reading an
   * output (`getOutput`, `flush`) computes it here first, so a read never
   * sees one out of date. Ticks are always computed here.
   */
  useWorker(client: IndicatorWorkerClient | null, options: IndicatorWorkerOptions = {}): void {
    this.worker.use(client, options);
  }

  register(plugin: IndicatorPlugin): void {
    const id = plugin.descriptor.id;
    const before = this.registry.get(id);
    if (before === plugin) return;
    this.registry.set(id, plugin);
    // The plugin it takes the place of is let go, once no instance draws it.
    if (before) this.letGo(before);
    if (!plugin.connect || this.connected.has(plugin)) return;
    const disconnect = plugin.connect({
      recompute: (config) => this.recomputeAsked(config),
      alert: (config, alerts) => this.alertsSent(config, alerts),
    });
    this.connected.set(plugin, typeof disconnect === 'function' ? disconnect : null);
  }

  /** Disconnect a plugin that is no longer registered, and that no instance is of or waits for. */
  private letGo(plugin: IndicatorPlugin): void {
    if (this.registry.get(plugin.descriptor.id) === plugin) return;
    for (const instance of this.instances.values()) {
      if (instance.plugin === plugin || instance.incoming?.plugin === plugin) return;
    }
    const disconnect = this.connected.get(plugin);
    this.connected.delete(plugin);
    disconnect?.();
  }

  /**
   * Register `plugin` and put it in the place of the plugin each instance of
   * its id is of, under the same instance id: its inputs where the new one
   * takes them, and its style, levels, pane and scale as they were. One whose
   * output comes later (`IndicatorOutput.pending`) takes the place once it is
   * in (`landReplacement`); till then the old one goes on being computed and
   * drawn. Returns the instances, and those replaced now. When the new one
   * throws, it is thrown on, with nothing replaced.
   */
  replace(plugin: IndicatorPlugin, data: DataSeries): { instanceIds: string[]; replaced: IndicatorReplaced[] } {
    this.runPending();
    const { id } = plugin.descriptor;
    const ofKind = [...this.instances.values()].filter((instance) => instance.config.id === id);
    const instances = ofKind.filter((instance) => instance.plugin !== plugin);
    const registered = this.registry.get(id);
    this.register(plugin);
    for (const instance of ofKind) this.dropIncoming(instance);
    try {
      for (const instance of instances) this.compute(this.beginReplacement(instance, plugin), data, undefined, true);
    } catch (err) {
      if (registered) this.register(registered);
      for (const instance of instances) this.dropIncoming(instance);
      throw err;
    }
    if (instances.length > 0) this.replacedIds.add(id);
    const replaced: IndicatorReplaced[] = [];
    for (const instance of instances) {
      const { incoming } = instance;
      if (incoming && !isPending(incoming)) replaced.push(this.takePlace(instance, incoming, data));
    }
    return { instanceIds: instances.map((instance) => instance.config.instanceId), replaced };
  }

  /** Whether what an instance waits for has its output in, over `data`. */
  replacementReady(instanceId: string, data: DataSeries): boolean {
    this.runPending();
    const instance = this.instances.get(instanceId);
    if (!instance?.incoming) return false;
    this.computeIncoming(instance, data);
    return instance.incoming !== undefined && !isPending(instance.incoming);
  }

  /**
   * Put what an instance waits for in its place when its output is in, over
   * `data`; null when it waits for nothing, or still waits.
   */
  landReplacement(instanceId: string, data: DataSeries): IndicatorReplaced | null {
    const ready = this.replacementReady(instanceId, data);
    const instance = this.instances.get(instanceId);
    return ready && instance?.incoming ? this.takePlace(instance, instance.incoming, data) : null;
  }

  /** Compute what waits to take an instance's place; one that throws is let go, and the one there is stays. */
  private computeIncoming(instance: IndicatorInstance, data: DataSeries): void {
    if (!instance.incoming) return;
    try {
      this.compute(instance.incoming, data, undefined, true);
    } catch (err) {
      console.warn(`Indicator "${instance.config.id}": the plugin to take its place failed, and the one before stays:`, err);
      this.dropIncoming(instance);
    }
  }

  /** `params` as the plugin there is now takes them, for an indicator whose plugin was replaced; others as they are. */
  fitParams<P extends Record<string, unknown>>(id: string, params: P): Partial<P> {
    const descriptor = this.registry.get(id)?.descriptor;
    return descriptor && this.replacedIds.has(id) ? (fittingParams(descriptor, params) as Partial<P>) : params;
  }

  private beginReplacement(instance: IndicatorInstance, plugin: IndicatorPlugin): IndicatorInstance {
    const { plugin: was, config } = instance;
    const params = keptParams(was.descriptor, plugin.descriptor, config.params);
    const incoming: IndicatorInstance = { ...instance, plugin, config: { ...config, params }, output: null, changedFrom: 0 };
    delete incoming.sourceBars;
    delete incoming.lineInput;
    instance.incoming = incoming;
    return incoming;
  }

  /** What an instance waits for, let go. */
  private dropIncoming(instance: IndicatorInstance): void {
    const { incoming } = instance;
    if (!incoming) return;
    delete instance.incoming;
    incoming.plugin.release?.(incoming.config);
    this.letGo(incoming.plugin);
  }

  /** `incoming` in the place of the instance: its plugin, config and output, and the style it had as the new plugin draws it. */
  private takePlace(instance: IndicatorInstance, incoming: IndicatorInstance, data: DataSeries): IndicatorReplaced {
    const { plugin: was, config: wasConfig } = instance;
    const { plugin, config } = incoming;
    const { instanceId } = wasConfig;
    this.worker.drop(instanceId);
    const lines = lineHeirs(was.descriptor, plugin.descriptor);
    const { style, taken } = keptStyle(
      { style: instance.style, taken: instance.themeLook }, was.descriptor, plugin.descriptor, lines, descriptorLook(plugin.descriptor, this.theme),
    );
    // What was changed on the instance while it waited, but for the inputs, which were brought along.
    const { params } = config;
    for (const key of Object.keys(config)) delete (config as unknown as Record<string, unknown>)[key];
    Object.assign(config, wasConfig, { params });
    // A pane has its own value scale: the left price scale is only for overlays.
    if (plugin.descriptor.placement === 'panel') delete config.scale;
    Object.assign(instance, { plugin, config, output: incoming.output, style, changedFrom: 0 });
    for (const key of ['sourceBars', 'lineInput'] as const) {
      delete instance[key];
      if (incoming[key]) Object.assign(instance, { [key]: incoming[key] });
    }
    delete instance.incoming;
    delete instance.themeLook;
    if (taken) instance.themeLook = taken;
    this.placeOnChartType(instance);
    was.release?.(wasConfig);
    this.letGo(was);
    this.followLines(instanceId, lines);
    this.order = null;
    this.computeDependents(instanceId, data);
    return { instanceId, wasPlacement: was.descriptor.placement, lines, lost: lostLines(lines) };
  }

  /** The indicators that read `instanceId`'s lines, on the keys those have now; one whose line is gone stays on it. */
  private followLines(instanceId: string, lines: LineHeirs): void {
    for (const instance of this.instances.values()) {
      for (const { plugin, config } of [instance, ...(instance.incoming ? [instance.incoming] : [])]) {
        const name = sourceParam(plugin.descriptor);
        const source = inputSource(plugin.descriptor, config.params);
        if (!name || source.kind !== 'line' || source.instanceId !== instanceId) continue;
        const to = heirOf(lines, source.key);
        if (to !== null && to !== source.key) config.params[name] = indicatorSource(instanceId, to);
      }
    }
  }

  /** Compute the indicators that read `instanceId`'s lines, directly or through others. */
  private computeDependents(instanceId: string, data: DataSeries): void {
    const readers = new Set(this.getDependents(instanceId));
    for (const each of this.ordered()) {
      if (readers.has(each.config.instanceId)) this.compute(each, data);
    }
  }

  /**
   * Who computes an instance again when its plugin's output comes in later
   * (`IndicatorPlugin.connect`): the chart, which holds the bars.
   */
  onRecompute(handler: ((instanceId: string) => void) | null): void {
    this.recomputeHandler = handler;
  }

  /**
   * Who is told the alerts an instance's plugin sends itself
   * (`IndicatorPluginHost.alert`): the chart, which tells its listeners.
   */
  onAlert(handler: ((instanceId: string, alerts: readonly IndicatorAlert[]) => void) | null): void {
    this.alertHandler = handler;
  }

  /** Let every instance and every plugin connected go: the chart is going. */
  disconnectPlugins(): void {
    for (const { plugin, config, incoming } of this.instances.values()) {
      plugin.release?.(config);
      incoming?.plugin.release?.(incoming.config);
    }
    for (const disconnect of this.connected.values()) disconnect?.();
    this.connected.clear();
    this.recomputeHandler = null;
    this.gone = true;
  }

  /** The built-ins whose code is on its way, for the instances that stand in for them. */
  private readonly standInLoads = new Map<BuiltInStandIn, Promise<void>>();

  /** When each built-in whose code could not load last failed: it is asked for again after a while. */
  private readonly standInFailures = new Map<BuiltInStandIn, number>();

  /** The engine's chart went (`disconnectPlugins`): code that comes after is left. */
  private gone = false;

  /** A built-in's code for the instance computed now: at once when it is in, else asked for. */
  private bringIn(standIn: BuiltInStandIn, instance: IndicatorInstance): void {
    const plugin = loadedBuiltIn(standIn.entry);
    if (plugin) this.adoptBuiltIn(standIn, plugin, instance);
    else this.loadStandIn(standIn);
  }

  /** Load a built-in's code, once; one that failed is asked for again only after a while. */
  private loadStandIn(standIn: BuiltInStandIn): void {
    if (this.standInLoads.has(standIn)) return;
    const failed = this.standInFailures.get(standIn);
    if (failed !== undefined && Date.now() - failed < BUILT_IN_RETRY_MS) return;
    const done = loadBuiltIn(standIn.entry).then(
      (plugin) => {
        this.standInLoads.delete(standIn);
        this.standInFailures.delete(standIn);
        this.adoptBuiltIn(standIn, plugin);
      },
      (error: unknown) => {
        this.standInLoads.delete(standIn);
        this.standInFailures.set(standIn, Date.now());
        console.warn(`Indicator "${standIn.descriptor.id}": its code could not be loaded; it is asked for again at its next computation after ${BUILT_IN_RETRY_MS / 1000} s:`, error);
      },
    );
    this.standInLoads.set(standIn, done);
  }

  /**
   * A built-in's code is in: it takes the place of what stood in for it, in the registry
   * (unless the host registered its own plugin under the id meanwhile) and in every instance,
   * and each instance is computed again by the chart, which holds the bars. `computing`, the
   * instance being computed now, goes on with it; the others are computed again once that is done.
   */
  private adoptBuiltIn(standIn: BuiltInStandIn, plugin: IndicatorPlugin, computing?: IndicatorInstance): void {
    if (this.gone) return;
    if (this.registry.get(standIn.descriptor.id) === standIn) this.register(plugin);
    for (const instance of this.instances.values()) {
      if (instance.incoming?.plugin === standIn) instance.incoming.plugin = plugin;
      if (instance.plugin !== standIn) continue;
      instance.plugin = plugin;
      if (instance === computing) continue;
      const { instanceId } = instance.config;
      if (computing) queueMicrotask(() => this.recomputeHandler?.(instanceId));
      else this.recomputeHandler?.(instanceId);
    }
  }

  /**
   * Resolves once the code of every built-in asked for is in and their instances computed
   * again: a built-in's values are pending till then (`IndicatorOutput.pending`). Rejects,
   * naming them, when the code of some could not load; they are asked for again later.
   */
  async whenPluginsLoaded(): Promise<void> {
    this.runPending();
    while (this.standInLoads.size > 0) await Promise.all(this.standInLoads.values());
    const failed = [...this.instances.values()]
      .filter(({ plugin }) => plugin instanceof BuiltInStandIn && this.standInFailures.has(plugin))
      .map(({ config }) => config.id);
    if (failed.length > 0) throw new Error(`The code of these indicators could not be loaded: ${[...new Set(failed)].join(', ')}`);
  }

  /** A plugin's output came in for `config`: the instance holding that very config, or waiting for it, is computed again. */
  private recomputeAsked(config: IndicatorConfig): void {
    const instance = this.instances.get(config.instanceId);
    if (instance && (instance.config === config || instance.incoming?.config === config)) this.recomputeHandler?.(config.instanceId);
  }

  /** A plugin's alerts for `config`: told for the instance that holds that very config, not one still waiting to take its place. */
  private alertsSent(config: IndicatorConfig, alerts: readonly IndicatorAlert[]): void {
    if (alerts.length === 0) return;
    if (this.instances.get(config.instanceId)?.config === config) this.alertHandler?.(config.instanceId, alerts);
  }

  getAvailableIndicators(): IndicatorDescriptor[] {
    return Array.from(this.registry.values()).map((p) => p.descriptor);
  }

  /**
   * Add an instance of indicator `id`. `options.pane` draws it in another
   * instance's pane, on that pane's scale.
   */
  addIndicator(
    id: string,
    params: Record<string, number | string | boolean> = {},
    data?: DataSeries,
    options: { pane?: string; scale?: OverlayScale; instanceId?: string } = {},
  ): string {
    const plugin = this.registry.get(id);
    if (!plugin) throw new Error(`Unknown indicator: ${id}`);

    const instanceId = this.claimInstanceId(id, options.instanceId);
    const config: IndicatorConfig = {
      id,
      instanceId,
      params: { ...plugin.descriptor.defaultConfig, ...params } as Record<string, number | string | boolean>,
      visible: true,
    };
    if (options.pane && this.canHost(options.pane)) config.pane = options.pane;
    if (options.scale === 'left' && plugin.descriptor.placement === 'overlay' && !config.pane) config.scale = 'left';
    if (this.exchangeTimeZone) config.exchangeTimeZone = this.exchangeTimeZone;
    if (this.sessionStart !== null) config.sessionStart = this.sessionStart;
    if (this.timeframe !== null) config.interval = this.timeframe;
    if (this.symbol) config.symbol = this.symbol;
    if (this.chartColors) config.chartColors = this.chartColors;
    if (this.visibleRange) config.visibleRange = this.visibleRange;

    // What the config sets, over the kind's defaults (setStyleDefaults), over the descriptor's look for the theme.
    const defaults = this.styleDefaults.get(id);
    const look = descriptorLook(plugin.descriptor, this.theme);
    const taken: ThemeLook = {};
    const fromLook = <K extends keyof ThemeLook>(key: K): ThemeLook[K] => {
      if (config.style?.[key] !== undefined || defaults?.[key] !== undefined) return undefined;
      taken[key] = look[key];
      return look[key];
    };
    const plots = { ...defaults?.plots, ...config.style?.plots };
    const style: ResolvedIndicatorStyle = {
      colors: config.style?.colors ?? defaults?.colors?.slice() ?? fromLook('colors')?.slice() ?? paletteFrom(freeColor([...this.instances.values()], id, plugin.descriptor.placement, config.pane ?? null)),
      lineWidths: config.style?.lineWidths ?? defaults?.lineWidths?.slice() ?? fromLook('lineWidths')?.slice() ?? [...DEFAULT_LINE_WIDTHS],
      opacity: config.style?.opacity ?? defaults?.opacity ?? fromLook('opacity') ?? DEFAULT_OPACITY,
      ...(Object.keys(plots).length > 0 ? { plots: copyPlots(plots) } : {}),
    };
    const themed = Object.values(taken).some((value) => value !== undefined);

    this.runPending();
    const instance: IndicatorInstance = { plugin, config, output: null, style, changedFrom: 0, offInterval: false, offChartType: false, ...(themed ? { themeLook: taken } : {}) };
    this.placeOnChartType(instance);
    this.instances.set(instanceId, instance);
    this.order = null;
    if (data) this.compute(instance, data);
    return instanceId;
  }

  removeIndicator(instanceId: string): void {
    this.worker.drop(instanceId);
    const gone = this.instances.get(instanceId);
    this.instances.delete(instanceId);
    this.order = null;
    if (!gone) return;
    this.dropIncoming(gone);
    gone.plugin.release?.(gone.config);
    this.letGo(gone.plugin);
  }

  /**
   * Change an instance's parameters; it and the indicators that read it are
   * recomputed. A source that would read, through other indicators, from the
   * instance itself is ignored (the old source stays).
   */
  updateIndicator(instanceId: string, params: Record<string, number | string | boolean>, data?: DataSeries): void {
    this.runPending();
    const instance = this.instances.get(instanceId);
    if (!instance) return;
    const name = sourceParam(instance.plugin.descriptor);
    if (name && name in params && this.readsFromItself(instanceId, { ...instance.config.params, ...params })) {
      const { [name]: _ignored, ...rest } = params;
      params = rest;
    }
    Object.assign(instance.config.params, params);
    delete instance.sourceBars;
    delete instance.lineInput;
    const { incoming } = instance;
    if (incoming) Object.assign(incoming.config.params, fittingParams(incoming.plugin.descriptor, params));
    this.order = null;
    if (!data) return;
    const affected = new Set([instanceId, ...this.getDependents(instanceId)]);
    for (const each of this.ordered()) {
      if (affected.has(each.config.instanceId)) this.compute(each, data);
    }
  }

  recalculateAll(data: DataSeries): void {
    // Everything is computed again: a tick waiting is part of it.
    this.pending = null;
    for (const instance of this.ordered()) this.compute(instance, data);
  }

  /**
   * `recalculateFrom`, later: before the next read of a value (a frame, an
   * alert check, the legend), once for all the ticks that came since, from
   * the earliest bar they touched. A live feed sending ticks faster than
   * frames then costs one recalculation a frame, not one a tick.
   */
  deferRecalculateFrom(data: DataSeries, from: number): void {
    this.worker.barsChanged();
    const pending = this.waitingOn(data);
    pending.from = Math.min(pending.from, from);
  }

  /**
   * `recalculateAll`, before the next read of a value, on the series `bars`
   * gives then: for one that is costly to make again at each tick. Whatever
   * else is put off until that read is part of it.
   */
  deferRecalculateAll(bars: () => DataSeries): void {
    this.worker.barsChanged();
    this.pending = { data: bars, from: 0, full: new Set() };
  }

  /** The computation waiting on `data`: the one there is, or a new one, once one on another series has run. */
  private waitingOn(data: DataSeries): PendingComputation {
    const pending = this.pending;
    // One of everything, on a series not made yet, is whatever this asks for too.
    if (pending && (pending.data === data || typeof pending.data === 'function')) return pending;
    // Another series than the one waiting: that one first.
    this.runPending();
    this.pending = { data, from: Infinity, full: new Set() };
    return this.pending;
  }

  /**
   * Run a deferred recalculation now, if one is waiting, and finish here
   * the full recomputes still running in the worker: every output is then
   * the bars' own.
   */
  flush(): void {
    // First: what waited may itself be sent to the worker.
    this.runPending();
    this.worker.settle();
  }

  /** The deferred recalculation, if one is waiting; what runs in the worker goes on there. */
  private runPending(): void {
    const pending = this.pending;
    if (!pending) return;
    this.pending = null;
    const { from, full } = pending;
    const data = typeof pending.data === 'function' ? pending.data() : pending.data;
    for (const instance of this.ordered()) {
      if (full.has(instance.config.instanceId)) this.compute(instance, data);
      else if (from !== Infinity) this.compute(instance, data, from);
    }
  }

  /**
   * Recompute after bars at index `from` and later changed or were appended,
   * with bars `[0, from)` untouched — a live tick (`from = length - 1`) or a
   * new bar (`from = length - 2`, re-finalising the bar that just closed).
   *
   * Plugins with an incremental `update` only touch the changed tail, so a
   * tick costs O(1)–O(period) per indicator instead of O(history); a full
   * `calculate` over 20k bars took ~30ms per tick on a desktop. Plugins
   * without `update`, or whose `update` declines, are fully recalculated.
   */
  recalculateFrom(data: DataSeries, from: number): void {
    // A tick waiting joins this one, from the earlier of the two bars.
    this.deferRecalculateFrom(data, from);
    this.runPending();
  }

  /**
   * Compute one instance from its source: the bars, a price source in
   * `close`, or another indicator's line. With `from`, bars before it are
   * unchanged (and so are the lines read from them) and an incremental
   * `update` is tried first.
   */
  private compute(instance: IndicatorInstance, data: DataSeries, from?: number, here = false): void {
    // What waits to take its place is asked for the same bars; a tick is left till it lands.
    if (from === undefined) this.computeIncoming(instance, data);
    if (!here && this.worker.takes(instance, data, from)) return;
    // A built-in that stands in for its code: the code when it is in (another chart loaded it),
    // else its values are pending and its code is asked for.
    if (instance.plugin instanceof BuiltInStandIn) this.bringIn(instance.plugin, instance);
    const { plugin, config } = instance;
    const source = inputSource(plugin.descriptor, config.params);
    if (source.kind === 'line') {
      this.computeFromLine(instance, data, source.instanceId, source.key, from);
      return;
    }
    delete instance.lineInput;
    let bars: DataSeries = data;
    if (source.kind === 'price') {
      instance.sourceBars = priceSourceBars(data, source.source, instance.sourceBars ?? null, from ?? 0);
      bars = instance.sourceBars;
    } else {
      delete instance.sourceBars;
    }
    const prev = instance.output;
    let next: IndicatorOutput | null = null;
    if (from !== undefined && from > 0 && prev && plugin.update) next = plugin.update(bars, config, prev, from, this.computeContext);
    instance.changedFrom = next ? Math.max(0, from! - (plugin.revisesBefore?.(config) ?? 0)) : 0;
    instance.output = next ?? plugin.calculate(bars, config, this.computeContext);
  }

  /**
   * Compute an instance from another indicator's line `key`. On a tick, only
   * the bars made of the changed part of the line are rebuilt — from `from`,
   * or from wherever the line itself last changed if that is earlier (a
   * fractal confirmed late, a repainting ZigZag) — and the plugin's `update`
   * runs on them. When the line changed before its first value, or before
   * the start of what is kept, it is recomputed in full.
   */
  private computeFromLine(instance: IndicatorInstance, data: DataSeries, sourceId: string, key: string, from?: number): void {
    const { plugin, config } = instance;
    const source = this.instances.get(sourceId);
    const line = source?.output?.series;
    const cached = instance.lineInput;
    const changed = from === undefined ? undefined : Math.min(from, source?.changedFrom ?? 0);
    if (
      changed !== undefined && line && plugin.update && cached && cached.raw.series && cached.aligned.series
      && cached.sourceId === sourceId && cached.key === key
      && cached.start < changed && changed <= cached.start + cached.bars.length
    ) {
      const { start, bars } = cached;
      bars.length = data.length - start;
      let last = bars[changed - 1 - start].close;
      for (let i = changed; i < data.length; i++) {
        const v = line[i]?.[key];
        if (v !== undefined && Number.isFinite(v)) last = v;
        bars[i - start] = { time: data[i].time, open: last, high: last, low: last, close: last, volume: data[i].volume };
      }
      const next = plugin.update(bars, config, cached.raw, changed - start, this.computeContext);
      if (next?.series) {
        // What this update rewrote, including bars before `changed` it may revise.
        const rewritten = Math.max(start, changed - (plugin.revisesBefore?.(config) ?? 0));
        cached.raw = next;
        if (start === 0) {
          cached.aligned = next;
        } else {
          const series = cached.aligned.series;
          series.length = data.length;
          for (let i = rewritten; i < data.length; i++) series[i] = next.series[i - start] ?? null;
          cached.aligned.values = next.values;
          cached.aligned.meta = next.meta;
          // A colour a bar first gave grows the palette its bars index; its own shapes change as it runs.
          cached.aligned.palette = next.palette;
          cached.aligned.drawings = next.drawings;
          cached.aligned.ahead = next.ahead;
        }
        instance.output = cached.aligned;
        instance.changedFrom = rewritten;
        return;
      }
    }
    instance.changedFrom = 0;
    const input = lineSourceBars(data, line, key);
    if (!input) {
      delete instance.lineInput;
      instance.output = emptyOutput(data.length);
      return;
    }
    const raw = plugin.calculate(input.bars, config, this.computeContext);
    const aligned = alignOutput(raw, input.start, data.length);
    instance.lineInput = { sourceId, key, start: input.start, bars: input.bars, raw, aligned };
    instance.output = aligned;
  }

  /** Instances ordered so each comes after the indicators it reads (insertion order otherwise). */
  private ordered(): IndicatorInstance[] {
    if (this.order) return this.order;
    const out: IndicatorInstance[] = [];
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (instance: IndicatorInstance): void => {
      const id = instance.config.instanceId;
      if (state.get(id)) return; // done, or a cycle: leave it where it is
      state.set(id, 'visiting');
      const source = inputSource(instance.plugin.descriptor, instance.config.params);
      const dep = source.kind === 'line' ? this.instances.get(source.instanceId) : undefined;
      if (dep) visit(dep);
      state.set(id, 'done');
      out.push(instance);
    };
    for (const instance of this.instances.values()) visit(instance);
    this.order = out;
    return out;
  }

  /** Whether `params` would make `instanceId` read, directly or through others, from its own lines. */
  private readsFromItself(instanceId: string, params: Readonly<Record<string, unknown>>): boolean {
    const instance = this.instances.get(instanceId);
    if (!instance) return false;
    let source = inputSource(instance.plugin.descriptor, params);
    const seen = new Set<string>();
    while (source.kind === 'line') {
      if (source.instanceId === instanceId) return true;
      if (seen.has(source.instanceId)) return false;
      seen.add(source.instanceId);
      const next = this.instances.get(source.instanceId);
      if (!next) return false;
      source = inputSource(next.plugin.descriptor, next.config.params);
    }
    return false;
  }

  /** Whether `hostId` owns a pane others can be drawn in: a pane indicator not itself drawn in another's pane. */
  private canHost(hostId: string): boolean {
    const host = this.instances.get(hostId);
    return !!host && host.plugin.descriptor.placement === 'panel' && !host.config.pane;
  }

  /** The instances that read `instanceId`'s lines, directly or through others. */
  getDependents(instanceId: string): string[] {
    const out: string[] = [];
    const seen = new Set([instanceId]);
    const queue = [instanceId];
    while (queue.length) {
      const id = queue.shift()!;
      for (const instance of this.instances.values()) {
        const source = inputSource(instance.plugin.descriptor, instance.config.params);
        const other = instance.config.instanceId;
        if (source.kind === 'line' && source.instanceId === id && !seen.has(other)) {
          seen.add(other);
          out.push(other);
          queue.push(other);
        }
      }
    }
    return out;
  }

  /**
   * The id for a new instance: `wanted` when it is free (an undo puts an
   * indicator back as it was), else a fresh one. Fresh ids never take one in
   * use, and the counter moves past an id put back, so none is handed out twice.
   */
  private claimInstanceId(id: string, wanted?: string): string {
    if (wanted && !this.instances.has(wanted)) {
      const n = Number(/_(\d+)$/.exec(wanted)?.[1]);
      if (Number.isSafeInteger(n) && n >= nextId) nextId = n + 1;
      return wanted;
    }
    let fresh = `tc_${id}_${nextId++}`;
    while (this.instances.has(fresh)) fresh = `tc_${id}_${nextId++}`;
    return fresh;
  }

  /** The instances drawn in `hostId`'s pane besides it, in order. */
  getPaneMembers(hostId: string): string[] {
    const out: string[] = [];
    for (const instance of this.instances.values()) {
      if (instance.config.pane === hostId) out.push(instance.config.instanceId);
    }
    return out;
  }

  /**
   * Move an instance into another instance's pane (`null`: back to its own
   * place). Still on its default colours, it takes one no line there has.
   */
  setPane(instanceId: string, hostId: string | null): boolean {
    const instance = this.instances.get(instanceId);
    if (!instance || hostId === instanceId || (hostId !== null && !this.canHost(hostId))) return false;
    if (hostId === null) delete instance.config.pane;
    else {
      instance.config.pane = hostId;
      // A pane has its own value scale: the left price scale is only for overlays.
      delete instance.config.scale;
    }
    if (isSeriesPalette(instance.style.colors)) {
      const placement = instance.plugin.descriptor.placement;
      const pane = instance.config.pane ?? null;
      const others = [...this.instances.values()];
      if (colorsInPane(others, placement, pane, instanceId).has(instance.style.colors[0])) {
        instance.style.colors = paletteFrom(freeColor(others, instance.config.id, placement, pane, instanceId));
      }
    }
    return true;
  }

  /** The instance's output over the bars as they are now: one still computing in the worker is finished here first. */
  getOutput(instanceId: string): IndicatorOutput | null {
    this.flush();
    return this.instances.get(instanceId)?.output ?? null;
  }

  /**
   * The output drawn now, without waiting for the worker: while a full
   * recompute runs there, the last one (null for an indicator just added).
   */
  peekOutput(instanceId: string): IndicatorOutput | null {
    this.runPending();
    return this.instances.get(instanceId)?.output ?? null;
  }

  /** Whether a full recompute runs in the worker: any, or `instanceId`'s or one whose line it reads. */
  isComputingInWorker(instanceId?: string): boolean {
    return this.worker.computing(instanceId);
  }

  /** Drop what runs in the worker without computing it, and stop using it (the chart is going). */
  stopWorker(): void {
    this.worker.stop();
  }

  /** Price-pane overlays, their backgrounds first and their bars painted next; those on the left scale draw with `leftViewport` (its range). */
  renderOverlays(ctx: CanvasRenderingContext2D, viewport: ViewportState, leftViewport?: ViewportState): void {
    for (const layer of ['background', 'bars', 'front'] as const) {
      for (const draw of this.overlayDraws(viewport, leftViewport, layer)) draw(ctx);
    }
    this.renderOverlayTables(ctx, viewport);
  }

  /**
   * The visible overlays as one drawing each, in order, for any 2D context
   * (the chart's, or one recording for the GPU). `'background'`: only the
   * backgrounds of those that have them, drawn before the bars; `'bars'`:
   * only their bars painted, drawn right after the bars; else all the rest.
   */
  overlayDraws(viewport: ViewportState, leftViewport?: ViewportState, layer: IndicatorLayer = 'front'): ((ctx: CanvasRenderingContext2D) => void)[] {
    this.runPending();
    const draws: ((ctx: CanvasRenderingContext2D) => void)[] = [];
    // The legend's boxes, asked for once as the frame's first label-drawing part is drawn, and the labels moved under them.
    let shared: SharedKeepOut | undefined;
    const sharedOf = (): SharedKeepOut => (shared ??= { keepOut: this.keepOut?.() ?? [], labelsUnder: [] });
    for (const instance of this.instances.values()) {
      const output = instance.output;
      if (!output || !isShown(instance)) continue;
      if (instance.plugin.descriptor.placement !== 'overlay' || instance.config.pane) continue;
      const part = this.layerOf(instance, layer);
      if (part === null) continue;
      const onLeft = instance.config.scale === 'left';
      const vp = onLeft ? leftViewport ?? viewport : viewport;
      // On the left scale its values are not prices: it paints no bars.
      const labels = part === undefined || part === 'front';
      draws.push((ctx) => instance.plugin.render(ctx, output, vp, instance.style, this.renderContext(part, !onLeft, labels ? sharedOf() : undefined)));
    }
    return draws;
  }

  /**
   * What of an instance a pass draws: for one without backgrounds, all of it
   * in front and nothing behind (its render is asked for no part, as before
   * there were parts); else the part asked for.
   */
  private layerOf(instance: IndicatorInstance, layer: IndicatorLayer): IndicatorLayer | undefined | null {
    const descriptor = instance.plugin.descriptor;
    const parts = hasBackground(descriptor) || hasBarColors(descriptor);
    if (layer === 'background') return hasBackground(descriptor) ? layer : null;
    if (layer === 'bars') return hasBarColors(descriptor) ? layer : null;
    return parts ? layer : undefined;
  }

  /**
   * What an instance's render is told: the theme, the part to draw, on the
   * price scale the bars' shape, and on the price pane (either scale), in
   * the part with its labels, the legend's boxes they keep clear of and the
   * labels of the frame moved under them.
   */
  private renderContext(layer: IndicatorLayer | undefined, onPrices = false, shared?: SharedKeepOut): IndicatorRenderContext {
    return {
      theme: this.theme,
      ...(layer !== undefined ? { layer } : {}),
      ...(onPrices && this.barShape ? { barShape: this.barShape } : {}),
      ...(shared && shared.keepOut.length > 0 ? shared : {}),
    };
  }

  /**
   * The shape the chart draws its price bars in, which a `barColor` plot
   * paints over: from its chart type (`barShapeOf`); null on a type whose
   * bars are not the data's own.
   */
  setBarShape(shape: BarShape | null): void {
    this.barShape = shape;
  }

  /** The boxes on the price pane an indicator's tables and labels keep clear of (the legend's rows), asked for as one is drawn. */
  setKeepOut(boxes: (() => readonly Rect[]) | null): void {
    this.keepOut = boxes;
  }

  /** The tables of those shown, each clear of the ones before it and of the boxes taken. */
  private renderTables(ctx: CanvasRenderingContext2D, of: readonly IndicatorInstance[], viewport: ViewportState, taken: () => readonly Rect[]): void {
    const shown = of.filter((instance) => isShown(instance) && hasTables(instance.output?.drawings));
    if (shown.length === 0) return;
    const { font, text, background } = this.theme;
    shown.reduce(
      (boxes, { output, style }) =>
        renderIndicatorTables(ctx, output?.drawings ?? [], viewport, style, { fontSize: font.sizeSmall, fontFamily: font.family, ink: text, ground: background }, boxes),
      taken(),
    );
  }

  /**
   * The tables of the price pane's indicators, over every line. Drawn on
   * their own, not with each indicator's lines: the GPU draws words over all
   * it draws, and another indicator's would show through a table.
   */
  renderOverlayTables(ctx: CanvasRenderingContext2D, viewport: ViewportState): void {
    this.runPending();
    const on = [...this.instances.values()].filter((instance) => instance.plugin.descriptor.placement === 'overlay' && !instance.config.pane);
    this.renderTables(ctx, on, viewport, () => this.keepOut?.() ?? []);
  }

  /** The tables of a pane's indicators, over their lines. */
  renderPanelTables(ctx: CanvasRenderingContext2D, instanceIds: readonly string[], viewport: ViewportState): void {
    this.runPending();
    this.renderTables(ctx, instanceIds.flatMap((id) => this.instances.get(id) ?? []), viewport, () => []);
  }

  /** Whether any visible overlay is drawn on the left scale. */
  hasLeftScaleOverlays(): boolean {
    return [...this.instances.values()].some((instance) => instance.config.scale === 'left' && isShown(instance));
  }

  /**
   * Put an overlay on the left scale or back on the price scale. False for
   * an unknown instance or one that isn't a price-pane overlay.
   */
  setScale(instanceId: string, scale: OverlayScale): boolean {
    const instance = this.instances.get(instanceId);
    if (!instance || instance.plugin.descriptor.placement !== 'overlay' || instance.config.pane) return false;
    if (scale === 'left') instance.config.scale = 'left';
    else delete instance.config.scale;
    return true;
  }

  /** An instance drawn in its pane: `'background'` its backgrounds only, drawn before the pane's levels; else the rest. */
  renderPanel(
    ctx: CanvasRenderingContext2D,
    instanceId: string,
    viewport: ViewportState,
    layer: IndicatorLayer = 'front',
  ): void {
    this.runPending();
    const instance = this.instances.get(instanceId);
    if (!instance?.output || !isShown(instance)) return;
    const part = this.layerOf(instance, layer);
    if (part === null) return;
    instance.plugin.render(ctx, instance.output, viewport, instance.style, this.renderContext(part));
  }

  /**
   * Each drawn line's value at the latest bar, in the colour it has there:
   * the tags on the value axis. Empty while hidden or still warming up.
   */
  getLatestValues(instanceId: string): { value: number; color: string }[] {
    this.runPending();
    const instance = this.instances.get(instanceId);
    return instance ? latestValues(instance) : [];
  }

  /**
   * `getLatestValues` of every visible price-pane indicator on one scale;
   * with `otherSymbolsOnly`, of those that draw another symbol (a compare on
   * a scale of its own, a spread), whose scale is there to read them.
   */
  getLatestOverlayValues(scale: OverlayScale = 'right', otherSymbolsOnly = false): { value: number; color: string }[] {
    this.runPending();
    return overlayLatestValues(this.instances.values(), scale, otherSymbolsOnly ? (instance) => SYMBOL_INDICATOR_IDS.has(instance.config.id) : undefined);
  }

  /** Get config for an active indicator instance */
  getIndicatorConfig(instanceId: string): IndicatorConfig | null {
    return this.instances.get(instanceId)?.config ?? null;
  }

  /** Toggle an indicator's visibility. Returns the new value, or null if not found. */
  setVisible(instanceId: string, visible: boolean): boolean | null {
    const instance = this.instances.get(instanceId);
    if (!instance) return null;
    instance.config.visible = visible;
    return visible;
  }

  isVisible(instanceId: string): boolean {
    return this.instances.get(instanceId)?.config.visible ?? false;
  }

  /** Whether the instance is drawn now: visible, and on the chart's interval. */
  isShown(instanceId: string): boolean {
    const instance = this.instances.get(instanceId);
    return instance ? isShown(instance) : false;
  }

  /**
   * The chart's interval (`'4h'`, `'100T'`), against which each instance's
   * `intervals` are read, and which each is given (`config.interval`). True
   * when that changed what is shown. With `data`, the indicators whose
   * values depend on it (`readsInterval`) and those that read their lines
   * are computed again before the next read; without, the caller recomputes.
   */
  setTimeframe(timeframe: string | null, data?: DataSeries): boolean {
    const moved = timeframe !== this.timeframe;
    this.timeframe = timeframe;
    let changed = false;
    for (const instance of this.instances.values()) changed = this.placeOnInterval(instance) || changed;
    for (const config of this.configs()) {
      if (timeframe !== null) config.interval = timeframe;
      else delete config.interval;
    }
    if (moved && data) {
      this.computeAgain(this.dependentsOf('readsInterval'), data);
    }
    return changed;
  }

  /**
   * What the chart's symbol is (`config.symbol`); null when not known. True
   * when it changed and an instance's values depend on it (`readsSymbol`).
   * With `data`, those and the ones that read their lines are computed
   * again before the next read; without, the caller recomputes.
   */
  setSymbol(symbol: IndicatorSymbol | null, data?: DataSeries): boolean {
    if (JSON.stringify(symbol) === JSON.stringify(this.symbol)) return false;
    const next = symbol ? Object.freeze({ ...symbol }) : null;
    this.symbol = next;
    for (const config of this.configs()) {
      if (next) config.symbol = next;
      else delete config.symbol;
    }
    const readers = this.dependentsOf('readsSymbol');
    if (data) this.computeAgain(readers, data);
    return readers.size > 0;
  }

  /**
   * The colours the chart is drawn in (`config.chartColors`); null when not
   * known. True when they changed and an instance's values depend on them
   * (`readsChartColors`). With `data`, those and the ones that read their
   * lines are computed again before the next read; without, the caller
   * recomputes.
   */
  setChartColors(colors: IndicatorChartColors | null, data?: DataSeries): boolean {
    const same = colors === null ? this.chartColors === null : this.chartColors !== null && colors.background === this.chartColors.background && colors.foreground === this.chartColors.foreground;
    if (same) return false;
    this.chartColors = colors ? Object.freeze({ background: colors.background, foreground: colors.foreground }) : null;
    for (const config of this.configs()) {
      if (this.chartColors) config.chartColors = this.chartColors;
      else delete config.chartColors;
    }
    const readers = this.dependentsOf('readsChartColors');
    if (data) this.computeAgain(readers, data);
    return readers.size > 0;
  }

  /**
   * The times of the first and the last bar in view (`config.visibleRange`);
   * null when not known. True when they changed and an instance's values
   * depend on them (`readsVisibleRange`), computed again as `setChartColors`
   * says.
   */
  setVisibleRange(range: IndicatorVisibleRange | null, data?: DataSeries): boolean {
    const same = range === null ? this.visibleRange === null : this.visibleRange !== null && range.from === this.visibleRange.from && range.to === this.visibleRange.to;
    if (same) return false;
    this.visibleRange = range ? Object.freeze({ from: range.from, to: range.to }) : null;
    for (const config of this.configs()) {
      if (this.visibleRange) config.visibleRange = this.visibleRange;
      else delete config.visibleRange;
    }
    const readers = this.dependentsOf('readsVisibleRange');
    if (data) this.computeAgain(readers, data);
    return readers.size > 0;
  }

  /** Whether an instance's values depend on the bars in view: the chart tells the engine of them only then. */
  readsVisibleRange(): boolean {
    return [...this.instances.values()].some(({ plugin }) => plugin.descriptor.readsVisibleRange === true);
  }

  /**
   * Where the indicators read other symbols' bars (`context.symbolSeries`):
   * the chart's own, as its app gave them. The instances reading one are
   * computed again by the caller when its bars come.
   */
  setSymbolSeriesSource(source: ((symbol: string) => DataSeries | undefined) | null): void {
    this.symbolSource = source;
  }

  /** Whether an instance's plugin names the symbols it reads (`symbolsOf`): a script may name more as it runs. */
  hasSymbolNamers(): boolean {
    for (const instance of this.instances.values()) if (instance.plugin.symbolsOf) return true;
    return false;
  }

  /**
   * The other symbols an instance reads, trimmed: the one an indicator
   * that compares with another symbol names (`'compareSymbol'`,
   * `'spread'`…), and those its plugin names for its inputs (`symbolsOf`).
   */
  getSymbolsRead(instanceId: string): string[] {
    const instance = this.instances.get(instanceId);
    if (!instance) return [];
    const { plugin, config } = instance;
    const out = new Set<string>();
    const named = config.params.symbol;
    if (SYMBOL_INDICATOR_IDS.has(config.id) && typeof named === 'string') out.add(named.trim());
    for (const symbol of plugin.symbolsOf?.(config) ?? []) if (typeof symbol === 'string') out.add(symbol.trim());
    out.delete('');
    return [...out];
  }

  /**
   * Where the indicators read bars at other intervals (`context.intervalSeries`):
   * the chart's own, as its app gave them. The instances reading them are
   * computed again by the caller when they come.
   */
  setIntervalSeriesSource(source: ((interval: TimeFrame, symbol?: string) => DataSeries | undefined) | null): void {
    this.intervalSource = source;
  }

  /**
   * The bars at other intervals an instance reads (`intervalsOf`), each
   * once, its symbol trimmed and left out when it is the chart's own; a read
   * with no interval is none.
   */
  getIntervalsRead(instanceId: string): IndicatorIntervalRead[] {
    const instance = this.instances.get(instanceId);
    if (!instance?.plugin.intervalsOf) return [];
    const out = new Map<string, IndicatorIntervalRead>();
    for (const read of instance.plugin.intervalsOf(instance.config)) {
      if (typeof read?.interval !== 'string' || (read.interval as string) === '') continue;
      const symbol = typeof read.symbol === 'string' ? read.symbol.trim() : '';
      const key = intervalReadKey(read.interval, symbol);
      if (!out.has(key)) out.set(key, symbol ? { interval: read.interval, symbol } : { interval: read.interval });
    }
    return [...out.values()];
  }

  /** Have instances computed again in full before the next read. */
  private computeAgain(ids: ReadonlySet<string>, data: DataSeries): void {
    if (ids.size === 0) return;
    const full = this.waitingOn(data).full;
    for (const id of ids) full.add(id);
  }

  /** Every instance's config, and that of what waits to take its place. */
  private configs(): IndicatorConfig[] {
    return [...this.instances.values()].flatMap(({ config, incoming }) => (incoming ? [config, incoming.config] : [config]));
  }

  /** Whether an instance's values depend on the chart's interval. */
  readsInterval(): boolean {
    return this.dependentsOf('readsInterval').size > 0;
  }

  /** The instances a change of the interval or the symbol moves: those that say they read it, and those that read their lines. */
  private dependentsOf(reads: 'readsInterval' | 'readsSymbol' | 'readsChartColors' | 'readsVisibleRange'): Set<string> {
    const out = new Set<string>();
    for (const { plugin, config } of this.instances.values()) {
      if (plugin.descriptor[reads] !== true) continue;
      out.add(config.instanceId);
      for (const id of this.getDependents(config.instanceId)) out.add(id);
    }
    return out;
  }

  /**
   * The exchange's IANA zone, which the indicators that start again each day,
   * week or month count their days in (`config.exchangeTimeZone`); null, UTC
   * itself, or a zone the browser does not know, for UTC's (the config then
   * has none). Not the zone the chart shows, so values stay the same however
   * times are displayed. True when it changed. With `data`, the indicators
   * that count days in it (`readsExchangeTimeZone`) and those that read
   * their lines are computed again before the next read, the others left as
   * they are; without, the caller recomputes.
   */
  setExchangeTimeZone(zone: string | null, data?: DataSeries): boolean {
    // UTC is no zone at all: a crypto feed's symbol switch, UTC to none and
    // back, then changes nothing and computes nothing again.
    const next = zone && !isUtcTimeZone(zone) && isValidTimeZone(zone) ? zone : null;
    if (next === this.exchangeTimeZone) return false;
    this.exchangeTimeZone = next;
    for (const config of this.configs()) {
      if (next) config.exchangeTimeZone = next;
      else delete config.exchangeTimeZone;
    }
    if (data) {
      const full = this.waitingOn(data).full;
      for (const id of this.zoneDependents()) full.add(id);
    }
    return true;
  }

  /**
   * When the trading day starts, in minutes after the exchange's midnight
   * (`config.sessionStart`): a session that runs past midnight starts it at
   * its open. Null, 0, or no minute of a day, for midnight (the config then
   * has none). True when it changed. With `data`, the indicators that count
   * days (`readsExchangeTimeZone`) and those reading their lines are
   * computed again before the next read; without, the caller recomputes.
   */
  setSessionStart(minute: number | null, data?: DataSeries): boolean {
    const next = minute !== null && Number.isFinite(minute) && minute > 0 && minute < MINUTES_A_DAY ? Math.round(minute) : null;
    if (next === this.sessionStart) return false;
    this.sessionStart = next;
    for (const config of this.configs()) {
      if (next !== null) config.sessionStart = next;
      else delete config.sessionStart;
    }
    if (data) {
      const full = this.waitingOn(data).full;
      for (const id of this.zoneDependents()) full.add(id);
    }
    return true;
  }

  /** The instances a change of the exchange's zone moves: those that read it, and those that read their lines. */
  private zoneDependents(): Set<string> {
    const out = new Set<string>();
    for (const instance of this.instances.values()) {
      // An indicator that starts again each period it is asked for (Volume Delta's `anchor`) reads the day too.
      const anchored = typeof instance.config.params.anchor === 'string' && instance.config.params.anchor !== 'all';
      if (!readsZone(instance.plugin) && !anchored) continue;
      out.add(instance.config.instanceId);
      for (const id of this.getDependents(instance.config.instanceId)) out.add(id);
    }
    return out;
  }

  /**
   * The intervals the instance shows on (null: all of them), checked as
   * `cleanIntervals` checks them. False when not found.
   */
  setIntervals(instanceId: string, intervals: IndicatorIntervals | null): boolean {
    const instance = this.instances.get(instanceId);
    if (!instance) return false;
    const clean = intervals ? cleanIntervals(intervals) : null;
    if (clean) instance.config.intervals = clean;
    else delete instance.config.intervals;
    this.placeOnInterval(instance);
    return true;
  }

  /** The intervals the instance shows on; null when all of them (or not found). */
  getIntervals(instanceId: string): IndicatorIntervals | null {
    const intervals = this.instances.get(instanceId)?.config.intervals;
    return intervals ? copyIntervals(intervals) : null;
  }

  /**
   * Whether the bars the chart draws carry times of their own. Off for the
   * types that redraw them (Renko bricks, Kagi lines…), whose times only
   * count them: an indicator that reads another symbol by time would read
   * it at the wrong bars there, and one that counts days would find none,
   * so neither is shown. True when that changed
   * what is shown.
   */
  setBarsTimed(on: boolean): boolean {
    if (on === this.barsTimed) return false;
    this.barsTimed = on;
    let changed = false;
    for (const instance of this.instances.values()) changed = this.placeOnChartType(instance) || changed;
    return changed;
  }

  /**
   * Mark the instance on or off the chart's type; true when that changed.
   * Off the bricks: one that reads another symbol by time, and one that says
   * it counts days, weeks or months (VWAP's anchor), as bricks have no days.
   */
  private placeOnChartType(instance: IndicatorInstance): boolean {
    const readsTime = SYMBOL_INDICATOR_IDS.has(instance.config.id) || instance.plugin.descriptor.readsExchangeTimeZone === true;
    const off = !this.barsTimed && readsTime;
    if (off === instance.offChartType) return false;
    instance.offChartType = off;
    return true;
  }

  /** Mark the instance on or off the chart's interval; true when that changed. */
  private placeOnInterval(instance: IndicatorInstance): boolean {
    const off = !shownOnInterval(instance.config.intervals, this.timeframe);
    if (off === instance.offInterval) return false;
    instance.offInterval = off;
    return true;
  }

  /** How the instance's levels are drawn, by price: its indicator's `levelLooks`. */
  getLevelLooks(instanceId: string): readonly IndicatorLevelLook[] | undefined {
    return this.instances.get(instanceId)?.plugin.descriptor.levelLooks;
  }

  /** The instance's reference levels: its own, else its indicator's defaults. */
  getLevels(instanceId: string): number[] {
    const instance = this.instances.get(instanceId);
    if (!instance) return [];
    return [...(instance.config.levels ?? instance.plugin.descriptor.levels ?? [])];
  }

  /**
   * Set the instance's reference levels; `null` goes back to the indicator's
   * defaults. Non-finite values are dropped. Returns false if not found.
   */
  setLevels(instanceId: string, levels: readonly number[] | null): boolean {
    const instance = this.instances.get(instanceId);
    if (!instance) return false;
    if (levels === null) delete instance.config.levels;
    else instance.config.levels = levels.filter((v) => Number.isFinite(v));
    return true;
  }

  /**
   * The value range of a pane over bars `[from, to]`, its members included.
   * With `log`, the range for a logarithmic scale: null when any of them has
   * a value at or below zero there (the pane stays linear); a member with
   * nothing visible yet is left out, as on a linear scale.
   */
  getPaneValueRange(instanceId: string, from: number, to: number, log = false): { min: number; max: number } | null {
    this.runPending();
    return paneRange(this.paneInstances(instanceId), from, to, log);
  }

  /**
   * The values a pane draws at bar `barIndex`, its members' too: each shown
   * line's value, for a drawing's magnet on the pane. Empty past the data.
   */
  getPaneValuesAt(instanceId: string, barIndex: number): number[] {
    this.runPending();
    return paneValuesAt(this.paneInstances(instanceId), barIndex);
  }

  /** The pane's own indicator and those drawn in it, which share one scale. */
  private paneInstances(instanceId: string): IndicatorInstance[] {
    const ids = [instanceId, ...this.getPaneMembers(instanceId)];
    return ids.map((id) => this.instances.get(id)).filter((instance) => instance !== undefined);
  }

  /** Get descriptor for an active indicator instance */
  getIndicatorDescriptor(instanceId: string): IndicatorDescriptor | null {
    return this.instances.get(instanceId)?.plugin.descriptor ?? null;
  }

  /** List all active indicator instances with their current config */
  getActiveIndicators(): ActiveIndicatorInfo[] {
    const result: ActiveIndicatorInfo[] = [];
    for (const [instanceId, instance] of this.instances) {
      result.push({
        instanceId,
        id: instance.config.id,
        params: { ...instance.config.params },
        descriptor: instance.plugin.descriptor,
        visible: instance.config.visible ?? true,
        shown: isShown(instance),
        ...(instance.offChartType ? { offChartType: true as const } : {}),
        ...(instance.config.intervals ? { intervals: copyIntervals(instance.config.intervals) } : {}),
        ...(instance.config.pane ? { pane: instance.config.pane } : {}),
        ...(instance.config.scale === 'left' ? { scale: 'left' as const } : {}),
      });
    }
    return result;
  }

  /**
   * Put the indicators in the order of `instanceIds` (the order they are
   * listed, drawn and stacked in a pane in), those not in it after, as they
   * were. Unknown ids are skipped. A reader is still computed after the
   * indicator it reads.
   */
  orderIndicators(instanceIds: readonly string[]): void {
    const next = new Map<string, IndicatorInstance>();
    for (const id of instanceIds) {
      const instance = this.instances.get(id);
      if (instance && !next.has(id)) next.set(id, instance);
    }
    for (const [id, instance] of this.instances) if (!next.has(id)) next.set(id, instance);
    this.instances = next;
    this.order = null;
  }

  /** The style the indicator draws with (a copy). */
  getIndicatorStyle(instanceId: string): ResolvedIndicatorStyle | null {
    const style = this.instances.get(instanceId)?.style;
    if (!style) return null;
    return {
      colors: [...style.colors],
      lineWidths: [...style.lineWidths],
      opacity: style.opacity,
      ...(style.plots ? { plots: copyPlots(style.plots) } : {}),
    };
  }

  /**
   * Update indicator style at runtime: colours, widths and opacity as given;
   * each plot's style merged into what it had.
   */
  updateIndicatorStyle(instanceId: string, style: Partial<ResolvedIndicatorStyle>): void {
    const instance = this.instances.get(instanceId);
    if (!instance) return;
    const { plots, ...rest } = style;
    Object.assign(instance.style, rest);
    if (plots) {
      const merged = copyPlots(instance.style.plots ?? {});
      for (const [key, plot] of Object.entries(plots)) merged[key] = { ...merged[key], ...plot };
      instance.style.plots = merged;
    }
  }

  /** Each plot's style in place of what it had (null: none), as a layout or an undo has them. */
  setPlotStyles(instanceId: string, plots: Record<string, IndicatorPlotStyle> | null): void {
    const instance = this.instances.get(instanceId);
    if (!instance) return;
    if (plots && Object.keys(plots).length > 0) instance.style.plots = copyPlots(plots);
    else delete instance.style.plots;
  }

  /**
   * The theme the chart draws with. Instances still on their descriptor's
   * look (`defaultStyle`) take the one for this theme; parts someone changed
   * stay as they are.
   */
  setTheme(theme: Theme): void {
    if (theme === this.theme) return;
    this.theme = theme;
    for (const instance of this.instances.values()) {
      if (!instance.themeLook) continue;
      const now = applyThemeLook(instance.style, instance.themeLook, descriptorLook(instance.plugin.descriptor, theme));
      if (now) instance.themeLook = now;
      else delete instance.themeLook;
    }
  }

  /**
   * Put the parts `keys` of an instance's style back on its descriptor's
   * look for the theme (`defaultStyle`), which it follows from then on: what
   * an undo or a layout that leaves them out means. Parts the descriptor
   * gives no look for stay as they are. True when anything changed.
   */
  followThemeLook(instanceId: string, keys: readonly ThemeLookKey[]): boolean {
    const instance = this.instances.get(instanceId);
    if (!instance || keys.length === 0) return false;
    const { taken, changed } = followLook(instance.style, instance.themeLook, descriptorLook(instance.plugin.descriptor, this.theme), keys);
    if (taken) instance.themeLook = taken;
    return changed;
  }

  /**
   * An instance's style without the parts its descriptor's look for the
   * theme gives (a copy), or null: what a saved layout keeps.
   */
  getOwnIndicatorStyle(instanceId: string): IndicatorStyleConfig | null {
    const instance = this.instances.get(instanceId);
    return instance ? ownStyle(instance.style, instance.themeLook) : null;
  }

  /**
   * The style indicators of kind `id` start with from now on (null: none of
   * their own). Those already on the chart keep theirs.
   */
  setStyleDefaults(id: string, style: IndicatorStyleConfig | null): void {
    if (style) this.styleDefaults.set(id, { ...style, ...(style.plots ? { plots: copyPlots(style.plots) } : {}) });
    else this.styleDefaults.delete(id);
  }

  /**
   * Compute the min/max of all visible overlay indicator values within a bar
   * index range. Called on every autoScale render (i.e. every pan/zoom
   * frame while any overlay indicator is active) — must stay O(visible
   * range), not O(dataset length). Walks `output.series` (array, indexed by
   * bar position) directly over `[from, to]` instead of iterating the full
   * `output.values` Map and discarding everything outside the range.
   */
  getOverlayPriceRange(from: number, to: number, scale: OverlayScale = 'right'): { min: number; max: number } | null {
    this.runPending();
    return overlayPriceRange(this.instances.values(), from, to, scale);
  }

  getPanelIndicators(): { instanceId: string; descriptor: IndicatorDescriptor }[] {
    return [...this.instances.values()]
      .filter((instance) => instance.plugin.descriptor.placement === 'panel')
      .map((instance) => ({ instanceId: instance.config.instanceId, descriptor: instance.plugin.descriptor }));
  }
}


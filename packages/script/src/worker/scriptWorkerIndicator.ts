import type {
  DataSeries,
  IndicatorComputeContext,
  IndicatorConfig,
  IndicatorDescriptor,
  IndicatorIntervalRead,
  IndicatorOutput,
  IndicatorPlugin,
  IndicatorPluginHost,
  OHLCBar,
} from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/core';
import type { Script, ScriptInputs } from '../defineScript.js';
import { limitsOf, type ScriptLimits } from '../limits.js';
import type { ScriptError } from '../outputs.js';
import { alertsToTell, marketKey } from '../alerts.js';
import { logsAfter, SETUP_BAR, type ScriptLog } from '../logs.js';
import { chartKey, describeScript, intervalSeriesOf, paramsKey, runOptionsOf, sameSymbolSeries, symbolSeriesOf, type SeriesByName } from '../scriptIndicator.js';
import type { PatchResponse, ScriptWorkerRequest } from './messages.js';
import { readRunAnswer, type Awaited } from './readResponse.js';
import { lowerTailOf, type LowerTail } from '../securityLower.js';

/** How long a request may go unanswered by default, in ms. */
const DEFAULT_TIMEOUT_MS = 5000;

/** What the page's side needs of a worker: `Worker` is one. */
export interface ScriptWorkerLike {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  terminate(): void;
}

export interface ScriptWorkerOptions {
  /**
   * Start the worker that serves the script (its module calls
   * `serveScripts`). Called when first needed, and again after a worker
   * was stopped. Start a new one each call: a worker given to several
   * scripts lets one read what is sent for another.
   */
  spawn: () => ScriptWorkerLike;
  /**
   * How long one request may go unanswered, in ms, the first load of the
   * bars among them, before the worker is stopped and the script it hung
   * on with it: a bar that never returns is stopped this way. Default 5000.
   */
  timeoutMs?: number;
  /** How far each run may go in the worker: loop steps a bar, numbers a list, ms a run. */
  limits?: ScriptLimits;
}

/** One instance's run in the worker, and the output the chart draws of it. */
interface Entry {
  readonly run: number;
  readonly config: IndicatorConfig;
  /** The inputs and the clock it was loaded with. */
  readonly key: string;
  /** The bars it was loaded with: others load it again, the same made anew (a price source's) take their place. */
  bars: DataSeries;
  /** What the chart draws: the instance's last output, kept while it loads again, till the first answer. */
  readonly output: IndicatorOutput;
  /** The bars the worker's run holds once what was sent is done. */
  length: number;
  /** The other symbols the run reads, as the worker said last for these inputs; none till it answered. */
  symbols: readonly string[];
  /** The other symbols' bars it was loaded with: others load it again. */
  others: SeriesByName;
  /** The lower intervals the run reads, as the worker said last for these inputs; none till it answered. */
  intervals: readonly IndicatorIntervalRead[];
  /** The lower intervals' bars it was loaded with: others load it again. */
  lower: SeriesByName;
  /** The bars as last sent; empty: load again at the next computation. */
  sent: string;
  /** Its load is not answered yet. */
  loading: boolean;
  /** Stopped: by a worker that hung on it, or one that could not run it. Loaded again only for other inputs or bars. */
  stopped: boolean;
  /**
   * Stopped by its worker: one that hung on it, or answered what no worker
   * answers. Loaded again only for other inputs or bars that do not go on
   * from these: a script that always hangs would otherwise start a worker
   * on every tick.
   */
  held: boolean;
  /** When each of its alerts last sent, as the worker last said: a run loaded in its place is told, and sends none of them twice for the live bar. */
  alertsSentAt?: readonly number[];
  /** The lines its script wrote, as the worker's run holds them: each answer brings those of the bars it ran. */
  logs: readonly ScriptLog[];
  /** The symbol and interval `alertsSentAt` is of: a run on another is told nothing of it. */
  market: string;
}

/** How the bars stand for what was sent: how many, and the last one. */
function sentOf(data: DataSeries): string {
  const last = data[data.length - 1];
  return last ? `${data.length}|${last.time}|${last.open}|${last.high}|${last.low}|${last.close}|${last.volume ?? 0}` : '0';
}

/** What an instance is loaded with besides the bars: its inputs, the exchange's clock, and what it reads of the chart. */
function keyOf(config: IndicatorConfig, descriptor: IndicatorDescriptor): string {
  return `${paramsKey(config.params)}|${config.exchangeTimeZone ?? ''}|${config.sessionStart ?? ''}|${chartKey(descriptor, config)}`;
}

/** Other symbols' bars as plain bars, as the worker is sent the chart's. */
function copiedSeries(others: SeriesByName): Record<string, OHLCBar[]> {
  return Object.fromEntries(Object.entries(others).map(([symbol, bars]) => [symbol, bars.map((bar) => ({ ...bar }))]));
}

/** Each lower interval's bars from the last one the run was given on, where only they changed or came; null where an older one changed or bars went. */
function lowerTailsOf(before: SeriesByName, after: SeriesByName): Record<string, LowerTail> | null {
  const tails: Record<string, LowerTail> = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const tail = lowerTailOf(before[key] ?? [], after[key] ?? []);
    if (tail === undefined) return null;
    if (tail) tails[key] = { from: tail.from, bars: tail.bars.map((bar) => ({ ...bar })) };
  }
  return tails;
}

/** Whether two series hold the same bars. */
function sameBars(a: DataSeries, b: DataSeries): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((bar, i) => {
    const other = b[i];
    return bar.time === other.time && bar.open === other.open && bar.high === other.high && bar.low === other.low && bar.close === other.close
      && (bar.volume ?? 0) === (other.volume ?? 0);
  });
}

/** Whether `next` is `bars` with ticks or new bars: the first bar and the last closed one are its own. */
function goesOn(bars: DataSeries, next: DataSeries): boolean {
  if (bars === next) return true;
  if (bars.length === 0 || next.length < bars.length) return false;
  return [0, Math.max(0, bars.length - 2)].every((i) => bars[i].time === next[i].time && bars[i].close === next[i].close);
}

/** No values yet: what is drawn till the first answer. */
function emptyOutput(length: number): IndicatorOutput {
  return { values: new IndicatorValueMap(), series: new Array(length).fill(null), pending: true, meta: { errors: [], logs: [] } };
}

/** `output` cut or padded to `length` bars: drawn as it was while the bars load again. */
function resized(output: IndicatorOutput, length: number): IndicatorOutput {
  const series = output.series!;
  if (series.length > length) series.length = length;
  while (series.length < length) series.push(null);
  return output;
}

/** Which script the worker runs: one it serves, or one it makes of a source. */
export interface WorkerScript {
  id: string;
  source?: string;
}

class ScriptWorkerIndicator extends IndicatorBase {
  private worker: ScriptWorkerLike | null = null;
  private readonly hosts = new Set<IndicatorPluginHost>();
  /** Each instance's run, by its config: a config is one instance on one chart. */
  private readonly entries = new WeakMap<IndicatorConfig, Entry>();
  /** The runs in the worker, by number. */
  private readonly runs = new Map<number, Entry>();
  /** Each request not yet answered, in the order sent: the worker answers in that order, and nothing else. */
  private pending: Awaited[] = [];
  /** The instances whose answers came this task: the chart is asked once for each. */
  private readonly due = new Set<Entry>();
  private nextRun = 1;
  private nextSeq = 1;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly timeoutMs: number;

  constructor(
    private readonly script: WorkerScript,
    readonly descriptor: IndicatorDescriptor,
    private readonly options: ScriptWorkerOptions,
  ) {
    super();
    this.timeoutMs = timeoutOf(options);
  }

  connect(host: IndicatorPluginHost): () => void {
    this.hosts.add(host);
    return () => {
      this.hosts.delete(host);
    };
  }

  /** The instance is gone: its run goes, and the worker once it runs nothing. */
  release(config: IndicatorConfig): void {
    const entry = this.entries.get(config);
    if (!entry) return;
    this.entries.delete(config);
    this.drop(entry);
    if (this.runs.size === 0) this.stopWorker();
  }

  /**
   * The worker's output for these bars when it has come, or is coming (a
   * tick sent meanwhile); otherwise the bars are sent to be run, and what
   * was drawn stays till the worker answers.
   */
  /** The other symbols the run reads, as the worker said once it ran them for these inputs: none till then. */
  symbolsOf(config: IndicatorConfig): readonly string[] {
    const entry = this.entries.get(config);
    return entry && entry.key === this.keyOf(config) ? entry.symbols : [];
  }

  /** The lower intervals the run reads, as the worker said once it ran them for these inputs: none till then. */
  intervalsOf(config: IndicatorConfig): readonly IndicatorIntervalRead[] {
    const entry = this.entries.get(config);
    return entry && entry.key === this.keyOf(config) ? entry.intervals : [];
  }

  calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
    const entry = this.entries.get(config);
    const others = symbolSeriesOf(this.symbolsOf(config), context);
    const lower = intervalSeriesOf(this.intervalsOf(config), context);
    // Other symbols' or lower intervals' bars came, or changed: the run is loaded with them.
    if (entry && (!sameSymbolSeries(entry.others, others) || !sameSymbolSeries(entry.lower, lower))) return this.load(data, config, entry, others, lower).output;
    if (entry?.held && entry.key === this.keyOf(config) && goesOn(entry.bars, data)) {
      // Its worker hung on it, or broke the protocol: the bars ticking on start no other.
      entry.bars = data;
      return resized(entry.output, data.length);
    }
    // Stopped, or waiting for an answer, or answered: the same bars are not sent again.
    const asked = entry && entry.key === this.keyOf(config) && (entry.stopped || (entry.sent !== '' && entry.sent === sentOf(data)));
    if (asked && sameBars(entry.bars, data)) {
      entry.bars = data;
      return entry.output;
    }
    if (entry?.loading && entry.key === this.keyOf(config) && goesOn(entry.bars, data)) {
      // The same bars, ticking: the load on its way is answered first, or a busy feed would put it off for ever.
      entry.sent = '';
      return resized(entry.output, data.length);
    }
    return this.load(data, config, entry, others, lower).output;
  }

  /** A tick, or new bars, sent to the worker one bar each; the output stays as it is till the answer comes. */
  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number, context?: IndicatorComputeContext): IndicatorOutput | null {
    const entry = this.entries.get(config);
    if (!entry || entry.output !== prev || entry.stopped || entry.key !== this.keyOf(config) || entry.bars !== data || entry.sent === '') return null;
    // Other symbols' bars changed: the full computation that follows loads them.
    if (!sameSymbolSeries(entry.others, symbolSeriesOf(entry.symbols, context))) return null;
    if (from < entry.length - 1 || from > entry.length || data.length < entry.length) {
      // An older bar changed, or bars went missing: the full computation that follows loads them again.
      entry.sent = '';
      return null;
    }
    // Lower intervals' bars that went on as the live bar did go with it; others load the run again.
    const lower = intervalSeriesOf(entry.intervals, context);
    const tails = sameSymbolSeries(entry.lower, lower) ? {} : lowerTailsOf(entry.lower, lower);
    // No bar to send them with: the full computation loads them.
    if (!tails || (Object.keys(tails).length > 0 && from >= data.length)) return null;
    entry.lower = lower;
    for (let i = from; i < data.length; i++) {
      const type = i === entry.length - 1 ? 'tick' : 'next';
      if (type === 'next') entry.length = i + 1;
      const intervals = i === from && Object.keys(tails).length > 0 ? { intervals: tails } : {};
      this.send(entry, { type, run: entry.run, seq: this.nextSeq++, bar: data[i], ...intervals }, entry.length);
    }
    resized(prev, data.length);
    entry.sent = sentOf(data);
    return prev;
  }

  /** What a run was made for: another loads the bars again. */
  private keyOf(config: IndicatorConfig): string {
    return keyOf(config, this.descriptor);
  }

  private load(data: DataSeries, config: IndicatorConfig, before: Entry | undefined, others: SeriesByName, lower: SeriesByName): Entry {
    if (before) this.drop(before);
    const key = this.keyOf(config);
    const entry: Entry = {
      run: this.nextRun++,
      config,
      key,
      // The same inputs read the same symbols: known till the answer says again.
      symbols: before?.key === key ? before.symbols : [],
      others,
      intervals: before?.key === key ? before.intervals : [],
      lower,
      bars: data,
      output: before ? resized(before.output, data.length) : emptyOutput(data.length),
      length: data.length,
      sent: sentOf(data),
      loading: true,
      stopped: false,
      held: false,
      logs: [],
      market: marketKey(config),
      ...(before?.alertsSentAt && before.market === marketKey(config) ? { alertsSentAt: before.alertsSentAt } : {}),
    };
    this.entries.set(config, entry);
    this.runs.set(entry.run, entry);
    this.send(entry, {
      type: 'load',
      run: entry.run,
      seq: this.nextSeq++,
      script: this.script.id,
      ...(this.script.source !== undefined ? { source: this.script.source } : {}),
      params: { ...config.params },
      options: {
        ...runOptionsOf(config, this.options.limits, copiedSeries(others), copiedSeries(lower)),
        ...(entry.alertsSentAt ? { alertsSentAt: [...entry.alertsSentAt] } : {}),
      },
      bars: data.map((bar) => ({ ...bar })),
    }, data.length);
    return entry;
  }

  /** Forget a run here and in the worker. */
  private drop(entry: Entry): void {
    if (!this.runs.delete(entry.run)) return;
    this.worker?.postMessage({ type: 'drop', run: entry.run } satisfies ScriptWorkerRequest);
  }

  /** `bars`: how many the run holds once the request is done. */
  private send(entry: Entry, request: Exclude<ScriptWorkerRequest, { type: 'drop' | 'describe' }>, bars: number): void {
    this.pending.push({ run: entry.run, seq: request.seq, bars });
    this.ensureWorker().postMessage(request);
    if (this.pending.length === 1) this.armTimer();
  }

  private ensureWorker(): ScriptWorkerLike {
    if (this.worker) return this.worker;
    const worker = this.options.spawn();
    worker.addEventListener('message', (event) => {
      if (this.worker === worker) this.receive(event.data);
    });
    this.worker = worker;
    return worker;
  }

  private stopWorker(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.pending = [];
    this.worker?.terminate();
    this.worker = null;
  }

  /** The oldest request has `timeoutMs` from now to be answered. */
  private armTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.timedOut(), this.timeoutMs);
  }

  private receive(data: unknown): void {
    const awaited = this.pending[0];
    let response;
    try {
      // Only the answer to the oldest request: the worker answers in order, once each.
      if (!awaited) throw new TypeError('not a script worker’s answer: no request was waiting');
      response = readRunAnswer(data, awaited);
    } catch (error) {
      return this.brokeProtocol((error as Error).message);
    }
    // Answered in the order sent: the oldest request is done, and the next has its own time.
    this.pending.shift();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.pending.length > 0) this.armTimer();
    const entry = this.runs.get(response.run);
    if (!entry) return;
    if (response.type === 'patch') this.apply(entry, response);
    else {
      const { message, line } = response;
      this.stop(entry, { bar: Math.max(0, entry.length - 1), message, ...(line !== undefined ? { line } : {}) });
    }
    this.recompute(entry);
  }

  private apply(entry: Entry, { from, points, ahead, palette, drawings, errors, symbols, intervals, alerts, alertsSentAt, logs, logsFrom }: PatchResponse): void {
    entry.loading = false;
    if (alertsSentAt) entry.alertsSentAt = alertsSentAt;
    // An answer that comes once the chart is bars further on is of bars no longer live.
    const told = alerts ? alertsToTell(alerts, entry.bars.length) : [];
    if (told.length > 0) {
      for (const host of this.hosts) host.alert?.(entry.config, told);
    }
    if (symbols) entry.symbols = symbols;
    if (intervals) entry.intervals = intervals;
    const out = entry.output;
    const series = out.series!;
    if (from === 0) {
      // A load's answer: what was drawn while it ran goes.
      out.values.clear();
      series.fill(null);
    }
    for (let k = 0; k < points.length; k++) {
      const i = from + k;
      // A point of a bar the chart no longer holds is passed over: the next load brings the bars as they are.
      if (i >= entry.bars.length) break;
      while (series.length <= i) series.push(null);
      this.writePoint(out, entry.bars, i, points[k]);
    }
    out.palette = palette;
    out.drawings = drawings ?? [];
    if (ahead) out.ahead = ahead;
    else delete out.ahead;
    delete out.pending;
    // A run that holds no line sends none: whatever was held is of a run before it.
    entry.logs = logs ? logsAfter(entry.logs, logs, logsFrom ?? SETUP_BAR) : [];
    out.meta = { ...out.meta, errors, logs: entry.logs };
  }

  /**
   * The worker did not answer in time. It answers in order, so it hung on
   * the oldest request: that run is stopped, the worker with it, and the
   * other runs load again in a new one.
   */
  private timedOut(): void {
    this.timer = null;
    const hung = this.pending[0]?.run;
    this.stopWorker();
    const runs = [...this.runs.values()];
    this.runs.clear();
    for (const entry of runs) {
      if (entry.run === hung) {
        this.stop(entry, { bar: Math.max(0, entry.length - 1), message: `the script did not answer within ${this.timeoutMs} ms, and was stopped`, limit: 'time' }, true);
      } else {
        entry.sent = '';
        entry.loading = false;
      }
      this.recompute(entry);
    }
  }

  /**
   * The worker sent what no worker of this package sends, or sent it
   * unasked: what runs in it is not what was asked for. It is stopped, and
   * every run it held with it; none starts another on its own.
   */
  private brokeProtocol(why: string): void {
    this.stopWorker();
    const runs = [...this.runs.values()];
    this.runs.clear();
    for (const entry of runs) {
      this.stop(entry, { bar: Math.max(0, entry.length - 1), message: `the worker was stopped: ${why}` }, true);
      this.recompute(entry);
    }
  }

  private stop(entry: Entry, error: ScriptError, held = false): void {
    entry.stopped = true;
    entry.held = held;
    entry.loading = false;
    this.runs.delete(entry.run);
    delete entry.output.pending;
    // The lines its run wrote till then: none of a run that never answered, whose output is still the one before's.
    entry.output.meta = { ...entry.output.meta, errors: [error], logs: entry.logs };
  }

  /** Ask the chart to compute the instance again, once for all the answers that came this task. */
  private recompute(entry: Entry): void {
    if (this.due.size === 0) queueMicrotask(() => this.flush());
    this.due.add(entry);
  }

  private flush(): void {
    const due = [...this.due];
    this.due.clear();
    for (const entry of due) {
      // An instance let go, or loaded again since, is passed over.
      if (this.entries.get(entry.config) !== entry) continue;
      for (const host of this.hosts) host.recompute(entry.config);
    }
  }
}

/**
 * A script as an indicator run in a worker: the page sends it the bars,
 * one bar each on a tick, and draws what it answers. A worker that does
 * not answer within `timeoutMs` is stopped, so a script that never returns
 * cannot hang the page. The worker's module serves the same script
 * (`serveScripts`); the setup runs here too, once, to know what it draws.
 *
 * ```ts
 * chart.registerIndicator(scriptWorkerIndicator(emaCross, {
 *   spawn: () => new Worker(new URL('./scripts.worker.ts', import.meta.url), { type: 'module' }),
 * }))
 * ```
 */
export function scriptWorkerIndicator(script: Script<ScriptInputs>, options: ScriptWorkerOptions): IndicatorPlugin {
  checkedOptions(options, 'scriptWorkerIndicator');
  return workerIndicator({ id: script.id }, describeScript(script), options);
}

/** A script as an indicator run in a worker, by what it draws. */
export function workerIndicator(script: WorkerScript, descriptor: IndicatorDescriptor, options: ScriptWorkerOptions): IndicatorPlugin {
  return new ScriptWorkerIndicator(script, descriptor, options);
}

/** A bad limit or timeout is refused as the indicator is made, not on its first run. */
export function checkedOptions(options: ScriptWorkerOptions, caller: string): void {
  if (options.limits) limitsOf(options.limits);
  if (options.timeoutMs !== undefined && !(options.timeoutMs > 0)) throw new RangeError(`${caller}: timeoutMs must be a positive number, not ${options.timeoutMs}`);
}

/** How long one request may go unanswered. */
export function timeoutOf(options: ScriptWorkerOptions): number {
  return options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
}

import type {
  DataSeries,
  IndicatorConfig,
  IndicatorDescriptor,
  IndicatorOutput,
  IndicatorPlugin,
  IndicatorPluginHost,
  IndicatorValue,
} from '@tradecanvas/commons';
import { IndicatorBase, IndicatorValueMap } from '@tradecanvas/core';
import type { Script, ScriptInputs } from '../defineScript.js';
import { limitsOf, type ScriptLimits } from '../limits.js';
import type { ScriptError } from '../outputs.js';
import { describeScript, paramsKey, runOptionsOf } from '../scriptIndicator.js';
import type { ScriptWorkerRequest, ScriptWorkerResponse } from './messages.js';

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
   * was stopped.
   */
  spawn: () => ScriptWorkerLike;
  /**
   * How long the worker may take to answer, in ms, before it is stopped
   * and the script with it: a bar that never returns is stopped this way.
   * Default 5000.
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
  /** The bars it was loaded with, by identity: other bars load it again. */
  readonly bars: DataSeries;
  readonly output: IndicatorOutput;
  /** The bars the worker's run holds once what was sent is done. */
  length: number;
  /** The last bar as last sent: bars that read otherwise were not sent. */
  sent: string;
  /** Requests sent and not answered. */
  waiting: number;
  /** Stopped: by a worker that did not answer, or one that could not run it. Loaded again only for other inputs or bars. */
  stopped: boolean;
}

/** How the bars stand for what was sent: how many, and the last one. */
function sentOf(data: DataSeries): string {
  const last = data[data.length - 1];
  return last ? `${data.length}|${last.time}|${last.open}|${last.high}|${last.low}|${last.close}|${last.volume ?? 0}` : '0';
}

/** What an instance is loaded with besides the bars: its inputs and the exchange's clock. */
function keyOf(config: IndicatorConfig): string {
  return `${paramsKey(config.params)}|${config.exchangeTimeZone ?? ''}|${config.sessionStart ?? ''}`;
}

function emptyOutput(length: number): IndicatorOutput {
  return { values: new IndicatorValueMap(), series: new Array(length).fill(null), meta: { errors: [] } };
}

class ScriptWorkerIndicator extends IndicatorBase {
  readonly descriptor: IndicatorDescriptor;
  private worker: ScriptWorkerLike | null = null;
  private readonly hosts = new Set<IndicatorPluginHost>();
  /** Each instance's run, by its config: a config is one instance on one chart. */
  private readonly entries = new WeakMap<IndicatorConfig, Entry>();
  /** The runs in the worker, by number. */
  private readonly runs = new Map<number, Entry>();
  private nextRun = 1;
  private nextSeq = 1;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly timeoutMs: number;

  constructor(
    private readonly script: Script<ScriptInputs>,
    private readonly options: ScriptWorkerOptions,
  ) {
    super();
    this.descriptor = describeScript(script);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  connect(host: IndicatorPluginHost): () => void {
    this.hosts.add(host);
    return () => {
      this.hosts.delete(host);
    };
  }

  /**
   * The worker's output for these bars when it has come, or is coming (a
   * tick sent meanwhile); otherwise the bars are sent to be run, and the
   * output is empty till the worker answers.
   */
  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const entry = this.entries.get(config);
    if (entry && entry.key === keyOf(config) && entry.bars === data && (entry.stopped || entry.sent === sentOf(data))) return entry.output;
    return this.load(data, config, entry).output;
  }

  /** A tick, or new bars, sent to the worker one bar each; the output stays as it is till the answer comes. */
  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    const entry = this.entries.get(config);
    if (!entry || entry.output !== prev || entry.stopped || entry.key !== keyOf(config) || entry.bars !== data) return null;
    // An older bar changed, or bars went missing: load them again.
    if (from < entry.length - 1 || from > entry.length || data.length < entry.length) return null;
    for (let i = from; i < data.length; i++) {
      const type = i === entry.length - 1 ? 'tick' : 'next';
      this.send(entry, { type, run: entry.run, seq: this.nextSeq++, bar: data[i] });
      if (type === 'next') entry.length = i + 1;
    }
    while (prev.series!.length < data.length) prev.series!.push(null);
    entry.sent = sentOf(data);
    return prev;
  }

  private load(data: DataSeries, config: IndicatorConfig, before: Entry | undefined): Entry {
    if (before) this.drop(before);
    const entry: Entry = {
      run: this.nextRun++,
      config,
      key: keyOf(config),
      bars: data,
      output: emptyOutput(data.length),
      length: data.length,
      sent: sentOf(data),
      waiting: 0,
      stopped: false,
    };
    this.entries.set(config, entry);
    this.runs.set(entry.run, entry);
    this.send(entry, {
      type: 'load',
      run: entry.run,
      seq: this.nextSeq++,
      script: this.script.id,
      params: { ...config.params },
      options: runOptionsOf(config, this.options.limits),
      bars: data.map((bar) => ({ ...bar })),
    });
    return entry;
  }

  /** Forget a run here and in the worker. */
  private drop(entry: Entry): void {
    this.runs.delete(entry.run);
    if (this.worker && !entry.stopped) this.worker.postMessage({ type: 'drop', run: entry.run } satisfies ScriptWorkerRequest);
  }

  private send(entry: Entry, request: ScriptWorkerRequest): void {
    entry.waiting++;
    this.ensureWorker().postMessage(request);
    if (!this.timer) this.armTimer();
  }

  private ensureWorker(): ScriptWorkerLike {
    if (this.worker) return this.worker;
    const worker = this.options.spawn();
    worker.addEventListener('message', (event) => {
      if (this.worker === worker) this.receive(event.data as ScriptWorkerResponse);
    });
    this.worker = worker;
    return worker;
  }

  /** The worker has `timeoutMs` from now to answer, while anything waits. */
  private armTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.timedOut(), this.timeoutMs);
  }

  private receive(response: ScriptWorkerResponse): void {
    const entry = this.runs.get(response.run);
    if (entry) {
      entry.waiting = Math.max(0, entry.waiting - 1);
      if (response.type === 'patch') this.apply(entry, response.from, response.points, response.palette, response.drawings, response.errors);
      else this.stop(entry, { bar: Math.max(0, entry.length - 1), message: response.message });
    }
    // An answer is progress: the clock starts again while anything still waits.
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if ([...this.runs.values()].some((each) => each.waiting > 0)) this.armTimer();
    if (entry) this.recompute(entry);
  }

  private apply(entry: Entry, from: number, points: (IndicatorValue | null)[], palette: string[], drawings: IndicatorOutput['drawings'], errors: ScriptError[]): void {
    const out = entry.output;
    const series = out.series!;
    for (let k = 0; k < points.length; k++) {
      const i = from + k;
      // A point of a bar the chart no longer holds is passed over: the next load brings the bars as they are.
      if (i >= entry.bars.length) break;
      while (series.length <= i) series.push(null);
      this.writePoint(out, entry.bars, i, points[k]);
    }
    out.palette = palette;
    out.drawings = drawings ?? [];
    out.meta = { ...out.meta, errors };
  }

  /** The worker did not answer in time: it is stopped, and with it every run it held. */
  private timedOut(): void {
    this.timer = null;
    this.worker?.terminate();
    this.worker = null;
    const runs = [...this.runs.values()];
    this.runs.clear();
    for (const entry of runs) {
      if (entry.waiting > 0) {
        this.stop(entry, { bar: Math.max(0, entry.length - 1), message: `the script did not answer within ${this.timeoutMs} ms, and was stopped`, limit: 'time' });
      } else {
        // Its run went with the worker: the next computation loads it again.
        entry.sent = '';
      }
      this.recompute(entry);
    }
  }

  private stop(entry: Entry, error: ScriptError): void {
    entry.stopped = true;
    entry.waiting = 0;
    this.runs.delete(entry.run);
    entry.output.meta = { ...entry.output.meta, errors: [error] };
  }

  private recompute(entry: Entry): void {
    for (const host of this.hosts) host.recompute(entry.config);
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
  // A bad limit is refused here, as the indicator is made.
  if (options.limits) limitsOf(options.limits);
  if (options.timeoutMs !== undefined && !(options.timeoutMs > 0)) throw new RangeError(`scriptWorkerIndicator: timeoutMs must be a positive number, not ${options.timeoutMs}`);
  return new ScriptWorkerIndicator(script, options);
}

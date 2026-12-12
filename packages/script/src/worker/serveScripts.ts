import type { IndicatorValue, OHLCBar } from '@tradecanvas/commons';
import type { Script, ScriptInputs } from '../defineScript.js';
import { MOST_ALERT_TIMES } from '../alerts.js';
import { SETUP_BAR } from '../logs.js';
import { lineOf } from '../errorLine.js';
import { describeScript } from '../scriptIndicator.js';
import { aheadOf, firstChanged, pointAt } from '../points.js';
import { ScriptRun } from '../ScriptRun.js';
import { withLowerTail, type LowerTail } from '../securityLower.js';
import type { DescribeRequest, LoadRequest, PatchResponse, ScriptWorkerRequest, ScriptWorkerResponse } from './messages.js';

/** How the worker answers. */
export type ScriptWorkerPost = (message: ScriptWorkerResponse) => void;

/** What a worker's global scope gives `serveScripts`: its messages in, and a way to answer. */
export interface ScriptWorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  postMessage(message: unknown): void;
}

/** What a worker serves besides the scripts it is given. */
export interface ScriptHandlerOptions {
  /**
   * Makes a script of a source the page sends (`scriptFromWorker`), in
   * whichever language: it throws when the source makes none
   * (`errorAtLine` says on which line). `id` is the page's for it. The
   * script made last is kept, so its runs do not make it again.
   */
  resolve?: (source: string, id: string) => Script<ScriptInputs>;
}

export interface ServeScriptsOptions extends ScriptHandlerOptions {
  /** Where the messages come and go; unset: the worker's own global scope. */
  scope?: ScriptWorkerScope;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * What changed in `run` once the bars from `ranFrom` on were run, `before`
 * bars having been there: the points as the chart reads them, and what the
 * run holds now.
 */
function patchOf(id: number, seq: number, run: ScriptRun, ranFrom: number, before: number): PatchResponse {
  const output = run.output;
  const from = firstChanged(output, ranFrom, before);
  const ahead = aheadOf(output);
  const points: (IndicatorValue | null)[] = [];
  for (let i = from; i < output.length; i++) points.push(pointAt(output, i));
  const logs = run.logs;
  // The bars before the first one run said what they said: a run from its first bar is sent its setup's lines too.
  const logsFrom = ranFrom > 0 ? ranFrom : SETUP_BAR;
  return {
    type: 'patch',
    run: id,
    seq,
    from,
    points,
    ...(ahead ? { ahead } : {}),
    palette: [...output.palette],
    drawings: [...output.drawings],
    errors: [...output.errors],
    ...(logs.length > 0 ? { logs: logs.filter((line) => line.bar >= logsFrom).map((line) => ({ ...line })), logsFrom } : {}),
    // None after a load, which sends none.
    ...(run.alerts.length > 0 ? { alerts: run.alerts.map((alert) => ({ ...alert })), alertsSentAt: run.alertsSentAt.slice(0, MOST_ALERT_TIMES) } : {}),
  };
}

/**
 * The worker's side, apart from the worker so a test can run it on its own
 * thread: each run the page loads is kept here, so a tick sends one bar
 * and gets back the points from that bar on.
 */
export function createScriptHandler(
  scripts: readonly Script<ScriptInputs>[],
  post: ScriptWorkerPost,
  options: ScriptHandlerOptions = {},
): (request: ScriptWorkerRequest) => void {
  const byId = new Map(scripts.map((script) => [script.id, script]));
  const runs = new Map<number, ScriptRun>();
  /** The bars at lower intervals each run was given, and those that went on since. */
  const lowerBars = new Map<number, Record<string, readonly OHLCBar[]>>();
  const fail = (run: number, seq: number, error: unknown) => post({ type: 'failed', run, seq, message: messageOf(error), ...lineOf(error) });
  const { resolve } = options;
  let made: { source: string; id: string; script: Script<ScriptInputs> } | null = null;

  /** The script asked for: one served, or made of its source. */
  const scriptOf = ({ script: id, source }: LoadRequest | DescribeRequest): Script<ScriptInputs> => {
    if (source === undefined) {
      const served = byId.get(id);
      if (!served) throw new Error(`no script '${id}' in this worker: give it to serveScripts`);
      return served;
    }
    if (!resolve) throw new Error('this worker makes no scripts of sources: give serveScripts a resolve');
    if (made?.source !== source || made.id !== id) made = { source, id, script: resolve(source, id) };
    return made.script;
  };

  /**
   * A run's lower intervals' bars with the tails sent in place of theirs.
   * One the run cannot follow (bars of a chart bar before the live one) runs
   * its bars again with them: true then, and every point is answered.
   */
  const followLower = (id: number, run: ScriptRun, tails: Record<string, LowerTail>): boolean => {
    const held = { ...(lowerBars.get(id) ?? {}) };
    for (const [key, tail] of Object.entries(tails)) held[key] = withLowerTail(held[key] ?? [], tail);
    lowerBars.set(id, held);
    if (run.followIntervals(held)) return false;
    run.load(run.bars);
    return true;
  };

  return (request) => {
    if (request.type === 'drop') {
      runs.delete(request.run);
      lowerBars.delete(request.run);
      return;
    }
    if (request.type === 'load') {
      runs.delete(request.run);
      lowerBars.delete(request.run);
      try {
        const run = new ScriptRun(scriptOf(request), request.params, request.options);
        run.load(request.bars);
        runs.set(request.run, run);
        lowerBars.set(request.run, { ...(request.options.intervalSeries ?? {}) });
        post({ ...patchOf(request.run, request.seq, run, 0, 0), symbols: [...run.symbols], intervals: run.intervals.map((read) => ({ ...read })) });
      } catch (error) {
        fail(request.run, request.seq, error);
      }
      return;
    }
    if (request.type === 'describe') {
      try {
        post({ type: 'described', seq: request.seq, descriptor: { ...describeScript(scriptOf(request)), id: request.script } });
      } catch (error) {
        fail(0, request.seq, error);
      }
      return;
    }
    const run = runs.get(request.run);
    if (!run) return fail(request.run, request.seq, `no run ${request.run} here: load it first`);
    // A new bar closes the one before, which runs again.
    const before = run.length;
    const named = run.symbols.length;
    try {
      const reloaded = request.intervals ? followLower(request.run, run, request.intervals) : false;
      if (request.type === 'tick') run.tick(request.bar);
      else run.next(request.bar);
      const patch = reloaded ? patchOf(request.run, request.seq, run, 0, 0) : patchOf(request.run, request.seq, run, Math.max(0, before - 1), before);
      // A symbol first named on this bar (`request.bySymbol`): the page asks for it.
      post(run.symbols.length > named ? { ...patch, symbols: [...run.symbols] } : patch);
    } catch (error) {
      // Always an answer: the page waits for one in order.
      runs.delete(request.run);
      lowerBars.delete(request.run);
      fail(request.run, request.seq, error);
    }
  };
}

/**
 * Serve `scripts` from a worker: call it in the worker's module, with the
 * scripts the page runs through `scriptWorkerIndicator`.
 *
 * ```ts
 * // scripts.worker.ts
 * import { serveScripts } from '@tradecanvas/script'
 * import { emaCross } from './emaCross'
 * serveScripts([emaCross])
 * ```
 *
 * With `resolve`, it also runs scripts the page has only the source of
 * (`scriptFromWorker`): `serveScripts([], { resolve: (source) => compile(source) })`.
 */
export function serveScripts(scripts: readonly Script<ScriptInputs>[], options: ServeScriptsOptions = {}): void {
  const { scope = self as unknown as ScriptWorkerScope, ...rest } = options;
  const handle = createScriptHandler(scripts, (message) => scope.postMessage(message), rest);
  scope.addEventListener('message', (event) => handle(event.data as ScriptWorkerRequest));
}

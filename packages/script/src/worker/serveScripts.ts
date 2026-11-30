import type { IndicatorValue } from '@tradecanvas/commons';
import type { Script, ScriptInputs } from '../defineScript.js';
import { pointAt } from '../points.js';
import { ScriptRun } from '../ScriptRun.js';
import type { PatchResponse, ScriptWorkerRequest, ScriptWorkerResponse } from './messages.js';

/** How the worker answers. */
export type ScriptWorkerPost = (message: ScriptWorkerResponse) => void;

/** What a worker's global scope gives `serveScripts`: its messages in, and a way to answer. */
export interface ScriptWorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  postMessage(message: unknown): void;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** What changed in `run` from bar `from`: the points as the chart reads them, and what the run holds now. */
function patchOf(id: number, seq: number, run: ScriptRun, from: number): PatchResponse {
  const output = run.output;
  const points: (IndicatorValue | null)[] = [];
  for (let i = from; i < output.length; i++) points.push(pointAt(output, i));
  return {
    type: 'patch',
    run: id,
    seq,
    from,
    points,
    palette: [...output.palette],
    drawings: [...output.drawings],
    errors: [...output.errors],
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
): (request: ScriptWorkerRequest) => void {
  const byId = new Map(scripts.map((script) => [script.id, script]));
  const runs = new Map<number, ScriptRun>();
  const fail = (run: number, seq: number, message: string) => post({ type: 'failed', run, seq, message });

  return (request) => {
    if (request.type === 'drop') {
      runs.delete(request.run);
      return;
    }
    if (request.type === 'load') {
      runs.delete(request.run);
      const script = byId.get(request.script);
      if (!script) return fail(request.run, request.seq, `no script '${request.script}' in this worker: give it to serveScripts`);
      try {
        const run = new ScriptRun(script, request.params, request.options);
        run.load(request.bars);
        runs.set(request.run, run);
        post(patchOf(request.run, request.seq, run, 0));
      } catch (error) {
        fail(request.run, request.seq, messageOf(error));
      }
      return;
    }
    const run = runs.get(request.run);
    if (!run) return fail(request.run, request.seq, `no run ${request.run} here: load it first`);
    // A new bar closes the one before, which runs again.
    const from = run.length - 1;
    try {
      if (request.type === 'tick') run.tick(request.bar);
      else run.next(request.bar);
      post(patchOf(request.run, request.seq, run, Math.max(0, from)));
    } catch (error) {
      // Always an answer: the page waits for one in order.
      runs.delete(request.run);
      fail(request.run, request.seq, messageOf(error));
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
 */
export function serveScripts(scripts: readonly Script<ScriptInputs>[], scope: ScriptWorkerScope = self as unknown as ScriptWorkerScope): void {
  const handle = createScriptHandler(scripts, (message) => scope.postMessage(message));
  scope.addEventListener('message', (event) => handle(event.data as ScriptWorkerRequest));
}

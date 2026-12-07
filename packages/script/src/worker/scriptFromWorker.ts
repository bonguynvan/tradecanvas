import type { IndicatorDescriptor, IndicatorPlugin } from '@tradecanvas/commons';
import type { ScriptLimit } from '../limits.js';
import type { DescribeRequest } from './messages.js';
import { readDescriptor } from './readDescriptor.js';
import { readFailed } from './readResponse.js';
import { checkedOptions, timeoutOf, workerIndicator, type ScriptWorkerOptions } from './scriptWorkerIndicator.js';

/** A script made of its source in the worker, which makes scripts of sources (`serveScripts`, `resolve`). */
export interface ScriptSourceOptions extends ScriptWorkerOptions {
  /** Its id as an indicator: unique among the chart's indicators. */
  id: string;
  /** Sent to the worker's `resolve` as it is; nothing of it runs on the page. */
  source: string;
}

/** Why a source made no script: what the worker's `resolve`, or the script's setup, threw. */
export class ScriptSourceError extends Error {
  /** The line of the source it stopped on, when known (`errorAtLine`). */
  readonly line: number | undefined;
  /** `'time'`: the worker did not answer, and was stopped. */
  readonly limit: ScriptLimit | undefined;

  constructor(message: string, at: { line?: number; limit?: ScriptLimit } = {}) {
    super(message);
    this.name = 'ScriptSourceError';
    this.line = at.line;
    this.limit = at.limit;
  }
}

function checked(options: ScriptSourceOptions, caller: string): void {
  if (typeof options.id !== 'string' || options.id.trim() === '') throw new Error(`${caller}: a script needs an id`);
  if (typeof options.source !== 'string') throw new TypeError(`${caller}: a script's source is a text`);
  checkedOptions(options, caller);
}

/** What the worker answered: what the source draws, or a throw of why it is no script; each read as a worker's answer may be anything. */
function descriptorIn(response: unknown, id: string): IndicatorDescriptor {
  const { type, seq, descriptor } = (typeof response === 'object' && response !== null ? response : {}) as { type?: unknown; seq?: unknown; descriptor?: unknown };
  if (seq === 0 && type === 'described') return readDescriptor(descriptor, id);
  if (seq === 0 && type === 'failed') {
    const failed = readFailed(response, 'it');
    throw new ScriptSourceError(failed.message, failed);
  }
  throw new ScriptSourceError('the worker did not say what the script draws');
}

/** What the worker says the source draws; the worker is stopped once it has, or has not in time. */
function describe(options: ScriptSourceOptions): Promise<IndicatorDescriptor> {
  const { id, source, spawn } = options;
  const timeoutMs = timeoutOf(options);
  const worker = spawn();
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<IndicatorDescriptor>((resolve, reject) => {
    timer = setTimeout(
      () => reject(new ScriptSourceError(`the script did not answer within ${timeoutMs} ms, and was stopped`, { limit: 'time' })),
      timeoutMs,
    );
    // Its module did not load: no need to wait for an answer.
    if (typeof Worker !== 'undefined' && worker instanceof Worker) {
      worker.addEventListener('error', (event) => reject(new ScriptSourceError(`the worker failed: ${event.message || 'its module did not load'}`)));
    }
    worker.addEventListener('message', (event) => {
      try {
        resolve(descriptorIn(event.data, id));
      } catch (error) {
        reject(error as Error);
      }
    });
    worker.postMessage({ type: 'describe', seq: 0, script: id, source } satisfies DescribeRequest);
  }).finally(() => {
    clearTimeout(timer);
    worker.terminate();
  });
}

/**
 * A script made of its source in a worker, as an indicator run there. The
 * worker's `resolve` makes the script, its setup runs there, and the page
 * is told what it draws, so nothing of it ever runs on the page. Rejects
 * with a `ScriptSourceError` when the source makes no script, or the worker
 * does not say within `timeoutMs`.
 *
 * ```ts
 * chart.replaceIndicator(await scriptFromWorker({
 *   id: 'mine', source: editor.value,
 *   spawn: () => new Worker(new URL('./scripts.worker.ts', import.meta.url), { type: 'module' }),
 * }))
 * ```
 */
export async function scriptFromWorker(options: ScriptSourceOptions): Promise<IndicatorPlugin> {
  checked(options, 'scriptFromWorker');
  const descriptor = await describe(options);
  return workerIndicator({ id: options.id, source: options.source }, descriptor, options);
}

/**
 * `scriptFromWorker` with the `descriptor` one gave before (the plugin's,
 * kept beside the source), at once: an app registers its saved scripts with
 * it before a layout that draws them is restored. The descriptor is read
 * field by field and a TypeError says what is wrong in one that is not a
 * script's: ask `scriptFromWorker` then, and whenever what makes scripts of
 * sources is a newer one.
 */
export function scriptFromWorkerNow(options: ScriptSourceOptions & { descriptor: unknown }): IndicatorPlugin {
  checked(options, 'scriptFromWorkerNow');
  return workerIndicator({ id: options.id, source: options.source }, readDescriptor(options.descriptor, options.id), options);
}

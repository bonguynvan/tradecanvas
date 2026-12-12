import type { DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { IndicatorBase } from './IndicatorBase.js';
import { outputOf } from './math.js';

/** What a running indicator keeps beside an output: its state as it was before the bar at `at`, the last one. */
interface Kept<S> {
  at: number;
  state: S;
}

/** A copy of a state: its numbers, and the lists and records it holds them in. */
function copyOf<T>(state: T): T {
  if (Array.isArray(state)) return state.map(copyOf) as T;
  if (state === null || typeof state !== 'object') return state;
  const copy: Record<string, unknown> = {};
  for (const key of Object.keys(state)) copy[key] = copyOf((state as Record<string, unknown>)[key]);
  return copy as T;
}

/**
 * An indicator that goes through the bars once, carrying a state from each
 * to the next: a running total, an exponential average, a stop that trails.
 * Every earlier bar is in its value, so no end of the series gives it alone.
 * It keeps its state as it was before the last bar, and a live tick takes
 * that bar again from there: the same steps `calculate` takes, so the same
 * value to the last digit, with one bar read in place of them all.
 *
 * A bar changed before the last one is computed in full: the state before it
 * is not kept.
 */
export abstract class RunningIndicator<S, P = IndicatorConfig> extends IndicatorBase {
  private kept = new WeakMap<IndicatorOutput, Kept<S>>();

  /** What the settings come to, read once for the bars computed and given to each step. */
  protected abstract settings(config: IndicatorConfig, data: DataSeries): P;

  /** The state before the first bar: numbers, and lists and records of them, which a copy is taken of. */
  protected abstract begin(settings: P): S;

  /**
   * Take `state` on by bar `i`, and give that bar's point, from the bars up
   * to `i` and the state alone. One that reads more (the bar after, how many
   * bars there are, how the first bars are spaced) declines in `update` for
   * as long as that can change a point it has given.
   */
  protected abstract step(state: S, data: DataSeries, i: number, settings: P): IndicatorValue | null;

  /** What `update` reads beside an output, sent from the worker with it (`WorkerStateful`). */
  workerState(output: IndicatorOutput): unknown {
    return this.kept.get(output);
  }

  /** Keep what the worker sent beside an output it computed (`WorkerStateful`). */
  adoptWorkerState(output: IndicatorOutput, state: unknown): void {
    const kept = state as Kept<S> | undefined;
    // Of the output's last bar, or of nothing this can go on from.
    if (kept && kept.at === (output.series?.length ?? 0) - 1) this.kept.set(output, kept);
  }

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const settings = this.settings(config, data);
    const state = this.begin(settings);
    const points: (IndicatorValue | null)[] = new Array(data.length).fill(null);
    const last = data.length - 1;
    let before: S | undefined;
    for (let i = 0; i <= last; i++) {
      if (i === last) before = copyOf(state);
      points[i] = this.step(state, data, i, settings);
    }
    const output = outputOf(data, points);
    if (before !== undefined) this.kept.set(output, { at: last, state: before });
    return output;
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    const kept = this.kept.get(prev);
    // A bar before the one the state is of changed: only all the bars give it.
    if (!kept || from < kept.at || !this.canResume(data, prev, from)) return null;
    const settings = this.settings(config, data);
    // A copy: a step that throws part way leaves what is kept as it was, for the next tick to go on from.
    const state = copyOf(kept.state);
    const last = data.length - 1;
    for (let i = kept.at; i <= last; i++) {
      if (i === last) {
        kept.at = last;
        kept.state = copyOf(state);
      }
      const point = this.step(state, data, i, settings);
      if (i >= from) this.writePoint(prev, data, i, point);
    }
    return prev;
  }
}

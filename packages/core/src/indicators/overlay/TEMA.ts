import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** One pass of the average: how many values it has taken, their sum till it has `period` of them, then its value. */
interface Pass {
  taken: number;
  sum: number;
  ema: number;
}

/** The three passes, each the average of the one before. */
interface Passes {
  first: Pass;
  second: Pass;
  third: Pass;
}

const pass = (): Pass => ({ taken: 0, sum: 0, ema: 0 });

/** `state` moved on by `v`: none for its first `period - 1` values, their average at the next, then an EMA. */
function next(state: Pass, v: number, period: number): number | null {
  const at = state.taken++;
  if (at < period - 1) {
    state.sum += v;
    return null;
  }
  state.ema = at === period - 1 ? (state.sum + v) / period : (v - state.ema) * (2 / (period + 1)) + state.ema;
  return state.ema;
}

/**
 * Triple Exponential Moving Average — `3*EMA1 - 3*EMA2 + EMA3`, where each
 * pass is the EMA of the previous pass's output. Reacts faster than a plain
 * EMA with far less lag than its name suggests (the triple-smoothing formula
 * cancels most of the lag a naive EMA-of-EMA-of-EMA would add).
 */
export class TEMAIndicator extends RunningIndicator<Passes, number> {
  descriptor: IndicatorDescriptor = {
    id: 'tema',
    name: 'Triple EMA',
    placement: 'overlay' as const,
    defaultConfig: { period: 20, source: 'close' },
    shortName: 'TEMA',
    inputs: { source: { source: true }, period: { kind: 'int', min: 1 } },
    plots: [{ key: 'value', title: 'TEMA', color: 0 }],
  };

  protected settings(config: IndicatorConfig): number {
    return getIntParam(config, 'period', 20, 1);
  }

  protected begin(): Passes {
    return { first: pass(), second: pass(), third: pass() };
  }

  protected step(state: Passes, data: DataSeries, i: number, period: number): IndicatorValue | null {
    // Each pass takes the values the one before it has: its first comes `period - 1` bars after that one's.
    const e1 = next(state.first, data[i].close, period);
    const e2 = e1 === null ? null : next(state.second, e1, period);
    const e3 = e2 === null ? null : next(state.third, e2, period);
    return e1 === null || e2 === null || e3 === null ? null : { value: 3 * e1 - 3 * e2 + e3 };
  }
}

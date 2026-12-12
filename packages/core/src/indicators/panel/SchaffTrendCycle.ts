import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { keepRecent, recent, type Num, type Recent } from '../math.js';

/** One stochastic-smoothing pass: its input at the last `cycle` bars, and its value; none before its first. */
interface Pass {
  past: Recent<Num>;
  value: number | undefined;
}

/** The two averages of the close, and the two passes over their difference. */
interface Cycle {
  fast: number;
  slow: number;
  first: Pass;
  second: Pass;
}

interface Settings {
  fast: number;
  slow: number;
  cycle: number;
}

const pass = (): Pass => ({ past: recent(), value: undefined });

/**
 * `state` moved on by `v`: %K over the last `cycle` values, then a
 * 0.5-factor recursive smoother. None until a full window of values is there,
 * nor while one of them is missing.
 */
function next(state: Pass, v: Num, cycle: number): Num {
  keepRecent(state.past, v, cycle);
  const items = state.past.items;
  if (items.length < cycle || v === undefined) return undefined;
  let ll = Infinity;
  let hh = -Infinity;
  for (let k = 0; k < cycle; k++) {
    const p = items[k];
    if (p === undefined) return undefined;
    if (p < ll) ll = p;
    if (p > hh) hh = p;
  }
  const k = hh - ll > 0 ? ((v - ll) / (hh - ll)) * 100 : 50;
  state.value = state.value === undefined ? k : state.value + 0.5 * (k - state.value);
  return state.value;
}

/**
 * Schaff Trend Cycle (Doug Schaff) — runs a MACD line through two passes of
 * stochastic smoothing to produce a fast, cyclic 0–100 trend oscillator that
 * turns earlier than MACD. Above 75 and turning down = overbought; below 25 and
 * turning up = oversold. Reference lines at 25 / 75.
 */
export class SchaffTrendCycleIndicator extends RunningIndicator<Cycle, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'stc',
    name: 'Schaff Trend Cycle',
    placement: 'panel' as const,
    defaultConfig: { fast: 23, slow: 50, cycle: 10, source: 'close' },
    shortName: 'STC',
    inputs: { source: { source: true }, fast: { kind: 'int', min: 1 }, slow: { kind: 'int', min: 1 }, cycle: { kind: 'int', min: 1 } },
    plots: [{ key: 'value', title: 'STC', color: 0 }],
    scale: { min: 0, max: 100 },
    levels: [25, 75],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { fast: getIntParam(config, 'fast', 23, 1), slow: getIntParam(config, 'slow', 50, 1), cycle: getIntParam(config, 'cycle', 10, 1) };
  }

  protected begin(): Cycle {
    return { fast: 0, slow: 0, first: pass(), second: pass() };
  }

  protected step(state: Cycle, data: DataSeries, i: number, { fast, slow, cycle }: Settings): IndicatorValue | null {
    // MACD line.
    const close = data[i].close;
    const kf = 2 / (fast + 1);
    const ks = 2 / (slow + 1);
    state.fast = i === 0 ? close : close * kf + state.fast * (1 - kf);
    state.slow = i === 0 ? close : close * ks + state.slow * (1 - ks);

    // First stochastic pass over MACD → smoothed %D; second pass over that → STC.
    const stc = next(state.second, next(state.first, state.fast - state.slow, cycle), cycle);
    return stc === undefined ? null : { value: Math.max(0, Math.min(100, stc)) };
  }
}

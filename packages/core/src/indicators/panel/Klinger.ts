import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** The bar before's price, trend and range, the range summed along the trend, and the three averages; none before the first bar. */
interface Flow {
  hlc: number | undefined;
  trend: number;
  dm: number;
  cm: number;
  fast: number | undefined;
  slow: number | undefined;
  signal: number | undefined;
}

interface Settings {
  fast: number;
  slow: number;
  signal: number;
}

/**
 * Klinger Volume Oscillator (Stephen Klinger) — compares volume flowing in/out
 * of an instrument to price movement to spot longer-term money-flow trends
 * while staying sensitive to short-term reversals. KVO crossing its signal line
 * (and the zero line) flags shifts. Zero-centered, auto-scaled.
 *
 * Volume Force = volume · |2·(dm/cm − 1)| · trend · 100, where dm = high − low,
 * cm accumulates dm while the trend persists; KVO = EMA(VF, fast) − EMA(VF, slow).
 */
export class KlingerIndicator extends RunningIndicator<Flow, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'kvo',
    name: 'Klinger Oscillator',
    placement: 'panel' as const,
    defaultConfig: { fast: 34, slow: 55, signal: 13 },
    inputs: { fast: { kind: 'int', min: 1 }, slow: { kind: 'int', min: 1 }, signal: { kind: 'int', min: 1 } },
    shortName: 'KVO',
    plots: [
      { key: 'value', title: 'KVO', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { fast: getIntParam(config, 'fast', 34, 1), slow: getIntParam(config, 'slow', 55, 1), signal: getIntParam(config, 'signal', 13, 1) };
  }

  protected begin(): Flow {
    return { hlc: undefined, trend: 1, dm: 0, cm: 0, fast: undefined, slow: undefined, signal: undefined };
  }

  protected step(state: Flow, data: DataSeries, i: number, { fast, slow, signal }: Settings): IndicatorValue | null {
    const kFast = 2 / (fast + 1);
    const kSlow = 2 / (slow + 1);
    const kSig = 2 / (signal + 1);
    const bar = data[i];
    const hlc = bar.high + bar.low + bar.close;
    const trend = state.hlc === undefined ? 1 : hlc > state.hlc ? 1 : -1;
    const dm = bar.high - bar.low;
    if (state.hlc === undefined) state.cm = dm;
    else state.cm = trend === state.trend ? state.cm + dm : state.dm + dm;
    const vf = state.cm !== 0 ? bar.volume * Math.abs(2 * (dm / state.cm - 1)) * trend * 100 : 0;

    state.fast = state.fast === undefined ? vf : vf * kFast + state.fast * (1 - kFast);
    state.slow = state.slow === undefined ? vf : vf * kSlow + state.slow * (1 - kSlow);
    const kvo = state.fast - state.slow;
    state.signal = state.signal === undefined ? kvo : kvo * kSig + state.signal * (1 - kSig);

    state.hlc = hlc;
    state.trend = trend;
    state.dm = dm;
    return i >= slow ? { value: kvo, signal: state.signal } : null;
  }
}

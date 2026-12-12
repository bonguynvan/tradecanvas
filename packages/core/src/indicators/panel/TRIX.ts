import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** The three averages, each of the one before, and the signal's. */
interface Averages {
  e1: number;
  e2: number;
  e3: number;
  signal: number;
}

interface Settings {
  period: number;
  signal: number;
}

/**
 * TRIX (Jack Hutson) — the percent rate of change of a triple-smoothed EMA of
 * close. Triple smoothing filters out cycles shorter than the period, leaving a
 * clean momentum line that oscillates around zero; a signal EMA of TRIX gives
 * crossover entries.
 */
export class TRIXIndicator extends RunningIndicator<Averages, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'trix',
    name: 'TRIX',
    placement: 'panel' as const,
    defaultConfig: { period: 15, signal: 9, source: 'close' },
    shortName: 'TRIX',
    inputs: { source: { source: true }, period: { kind: 'int', min: 1 }, signal: { kind: 'int', min: 1 } },
    plots: [
      { key: 'value', title: 'TRIX', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { period: getIntParam(config, 'period', 15, 1), signal: getIntParam(config, 'signal', 9, 1) };
  }

  protected begin(): Averages {
    return { e1: 0, e2: 0, e3: 0, signal: 0 };
  }

  protected step(state: Averages, data: DataSeries, i: number, { period, signal }: Settings): IndicatorValue | null {
    const close = data[i].close;
    if (i === 0) {
      // Each average starts at its first value; the rate of change at 0, and so its signal.
      state.e1 = state.e2 = state.e3 = close;
      return null;
    }
    const k = 2 / (period + 1);
    const before = state.e3;
    state.e1 = close * k + state.e1 * (1 - k);
    state.e2 = state.e1 * k + state.e2 * (1 - k);
    state.e3 = state.e2 * k + state.e3 * (1 - k);
    const trix = before !== 0 ? ((state.e3 - before) / before) * 100 : 0;
    const ks = 2 / (signal + 1);
    state.signal = trix * ks + state.signal * (1 - ks);
    // Skip the first 3·period bars where the triple EMA hasn't settled.
    return i >= 3 * period ? { value: trix, signal: state.signal } : null;
  }
}

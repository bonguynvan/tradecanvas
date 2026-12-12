import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** The change and its size, each smoothed twice, and the signal's average. */
interface Averages {
  move: number;
  moveTwice: number;
  size: number;
  sizeTwice: number;
  signal: number;
}

interface Settings {
  long: number;
  short: number;
  signal: number;
}

/** An EMA's next value: `value` moved to `v`. */
function toward(value: number, v: number, period: number): number {
  return (v - value) * (2 / (period + 1)) + value;
}

export class TSIIndicator extends RunningIndicator<Averages, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'tsi',
    name: 'True Strength Index',
    placement: 'panel' as const,
    defaultConfig: { longPeriod: 25, shortPeriod: 13, signalPeriod: 7, source: 'close' },
    shortName: 'TSI',
    inputs: { source: { source: true }, longPeriod: { kind: 'int', min: 1 }, shortPeriod: { kind: 'int', min: 1 }, signalPeriod: { kind: 'int', min: 1 } },
    plots: [
      { key: 'tsi', title: 'TSI', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): Settings {
    return {
      long: getIntParam(config, 'longPeriod', 25, 1),
      short: getIntParam(config, 'shortPeriod', 13, 1),
      signal: getIntParam(config, 'signalPeriod', 7, 1),
    };
  }

  protected begin(): Averages {
    return { move: 0, moveTwice: 0, size: 0, sizeTwice: 0, signal: 0 };
  }

  protected step(state: Averages, data: DataSeries, i: number, { long, short, signal }: Settings): IndicatorValue | null {
    if (i === 0) return null;
    const move = data[i].close - data[i - 1].close;
    const size = Math.abs(move);
    // Each average starts at its first value, the second bar's.
    const first = i === 1;
    state.move = first ? move : toward(state.move, move, long);
    state.moveTwice = first ? state.move : toward(state.moveTwice, state.move, short);
    state.size = first ? size : toward(state.size, size, long);
    state.sizeTwice = first ? state.size : toward(state.sizeTwice, state.size, short);
    const tsi = state.sizeTwice === 0 ? 0 : (state.moveTwice / state.sizeTwice) * 100;
    state.signal = first ? tsi : toward(state.signal, tsi, signal);
    return { tsi, signal: state.signal };
  }
}

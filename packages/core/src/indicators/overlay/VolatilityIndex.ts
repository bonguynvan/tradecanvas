import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam, getNumberParam } from '../params.js';
import { rmaNext, smoothing, trueRangeAt, type Smoothing } from '../math.js';

/** The average range, the side it is on (none before the first range), and the significant close: the highest since turning long, the lowest since turning short. */
interface Stop {
  atr: Smoothing;
  long: boolean | null;
  extreme: number;
}

interface Settings {
  period: number;
  mult: number;
}

/**
 * Volatility Index (Wilder's volatility system): a stop and reverse that
 * trails the most extreme close since the last turn by `mult` times the
 * average true range (Wilder's smoothing over `period` bars): under the
 * closes while long, over them while short, turning when a close crosses it.
 */
export class VolatilityIndexIndicator extends RunningIndicator<Stop, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'volindex',
    name: 'Volatility Index',
    placement: 'overlay',
    defaultConfig: { period: 7, mult: 3 },
    shortName: 'VI',
    inputs: { period: { kind: 'int', min: 1 }, mult: { kind: 'number', label: 'ATR multiple', min: 0.1, step: 0.1 } },
    plots: [{ key: 'sar', title: 'Stop', color: 0, kind: 'dots', tone: { field: 'long' }, downColor: 1 }],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { period: getIntParam(config, 'period', 7, 1), mult: Math.max(0.1, getNumberParam(config, 'mult', 3)) };
  }

  protected begin(): Stop {
    return { atr: smoothing(), long: null, extreme: 0 };
  }

  protected step(state: Stop, data: DataSeries, i: number, { period, mult }: Settings): IndicatorValue | null {
    const range = rmaNext(state.atr, trueRangeAt(data, i), period);
    if (range === undefined) return null;
    const close = data[i].close;
    const arc = range * mult;
    if (state.long === null) {
      // The first bar with a range: the side of the move so far.
      state.long = close >= data[0].close;
      state.extreme = close;
    } else if (state.long) {
      state.extreme = Math.max(state.extreme, close);
      if (close < state.extreme - arc) {
        state.long = false;
        state.extreme = close;
      }
    } else {
      state.extreme = Math.min(state.extreme, close);
      if (close > state.extreme + arc) {
        state.long = true;
        state.extreme = close;
      }
    }
    return { sar: state.long ? state.extreme - arc : state.extreme + arc, long: state.long ? 1 : 0 };
  }
}

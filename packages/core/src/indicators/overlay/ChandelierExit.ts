import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getNumberParam, getIntParam } from '../params.js';
import { trueRangeAt } from '../math.js';

/** The average range: its first `period` ranges summed, then averaged and smoothed. */
interface Range {
  atr: number;
}

interface Settings {
  period: number;
  mult: number;
}

/**
 * Chandelier Exit (Chuck LeBeau) — ATR-based trailing stop levels.
 *   long exit  = highest high(n) − mult · ATR(n)
 *   short exit = lowest low(n)  + mult · ATR(n)
 * A long position trails the long-exit line; a short trails the short-exit
 * line. Drawn as two lines (green long stop, red short stop).
 */
export class ChandelierExitIndicator extends RunningIndicator<Range, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'chandelier',
    name: 'Chandelier Exit',
    placement: 'overlay' as const,
    defaultConfig: { period: 22, multiplier: 3 },
    inputs: { period: { kind: 'int', min: 1 }, multiplier: { kind: 'number', min: 0.1, step: 0.1 } },
    shortName: 'CE',
    plots: [
      { key: 'long', title: 'Long', color: 0, lineStyle: 'dashed' },
      { key: 'short', title: 'Short', color: 1, lineStyle: 'dashed' },
    ],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { period: getIntParam(config, 'period', 22, 1), mult: getNumberParam(config, 'multiplier', 3) };
  }

  protected begin(): Range {
    return { atr: 0 };
  }

  protected step(state: Range, data: DataSeries, i: number, { period, mult }: Settings): IndicatorValue | null {
    if (i === 0) return null;
    // Wilder ATR, of the ranges from the second bar on.
    const range = trueRangeAt(data, i);
    if (i <= period) {
      state.atr += range;
      if (i < period) return null;
      state.atr /= period;
    } else {
      state.atr = (state.atr * (period - 1) + range) / period;
    }
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (data[j].high > hh) hh = data[j].high;
      if (data[j].low < ll) ll = data[j].low;
    }
    return { long: hh - mult * state.atr, short: ll + mult * state.atr };
  }
}

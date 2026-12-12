import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** The closes of the last `period` bars summed, and the average range: its first `period` ranges summed, then averaged and smoothed. */
interface Sums {
  closes: number;
  atr: number;
}

/**
 * Pretty Good Oscillator (Mark Johnson) — the distance of the close from its
 * SMA, measured in units of Average True Range. Because it is ATR-normalised,
 * the ±3 reference levels mean the same thing across instruments: breakouts
 * trade above +3 / below −3, while reversions cross back through zero.
 *
 * PGO = (close − SMA(close, n)) / ATR(n)
 */
export class PrettyGoodOscillatorIndicator extends RunningIndicator<Sums, number> {
  descriptor: IndicatorDescriptor = {
    id: 'pgo',
    name: 'Pretty Good Oscillator',
    placement: 'panel' as const,
    defaultConfig: { period: 14 },
    inputs: { period: { kind: 'int', min: 1 } },
    shortName: 'PGO',
    plots: [{ key: 'value', title: 'PGO', color: 0 }],
    levels: [-3, 0, 3],
  };

  protected settings(config: IndicatorConfig): number {
    return getIntParam(config, 'period', 14, 1);
  }

  protected begin(): Sums {
    return { closes: 0, atr: 0 };
  }

  protected step(state: Sums, data: DataSeries, i: number, period: number): IndicatorValue | null {
    // Wilder-smoothed ATR, of the ranges from the second bar on.
    if (i > 0) {
      const range = Math.max(data[i].high - data[i].low, Math.abs(data[i].high - data[i - 1].close), Math.abs(data[i].low - data[i - 1].close));
      if (i <= period) {
        state.atr += range;
        if (i === period) state.atr /= period;
      } else {
        state.atr = (state.atr * (period - 1) + range) / period;
      }
    }
    state.closes += data[i].close;
    if (i >= period) state.closes -= data[i - period].close;
    if (i < period || !(state.atr > 0)) return null;
    return { value: (data[i].close - state.closes / period) / state.atr };
  }
}

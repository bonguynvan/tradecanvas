import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** The rises and the falls: summed over their first `period` bars, then averaged and smoothed. */
interface Averages {
  up: number;
  down: number;
}

interface Settings {
  period: number;
  momentum: number;
}

/**
 * Relative Momentum Index (Roger Altman) — a generalisation of RSI that
 * compares the close to the close `momentum` bars ago instead of one bar ago,
 * then Wilder-smooths the up/down moves over `period`. Larger momentum lookback
 * yields a smoother, less twitchy 0–100 oscillator. 30 / 70 reference bands.
 */
export class RelativeMomentumIndexIndicator extends RunningIndicator<Averages, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'rmi',
    name: 'Relative Momentum Index',
    placement: 'panel' as const,
    defaultConfig: { period: 20, momentum: 5, source: 'close' },
    shortName: 'RMI',
    inputs: { source: { source: true }, period: { kind: 'int', min: 1 }, momentum: { kind: 'int', min: 1 } },
    plots: [{ key: 'value', title: 'RMI', color: 0 }],
    scale: { min: 0, max: 100 },
    levels: [30, 70],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { period: getIntParam(config, 'period', 20, 1), momentum: getIntParam(config, 'momentum', 5, 1) };
  }

  protected begin(): Averages {
    return { up: 0, down: 0 };
  }

  protected step(state: Averages, data: DataSeries, i: number, { period, momentum }: Settings): IndicatorValue | null {
    // Wilder seed over the first `period` momentum-changes after the first, the bars momentum + 1 to momentum + period.
    if (i <= momentum) return null;
    const change = data[i].close - data[i - momentum].close;
    const up = change > 0 ? change : 0;
    const down = change < 0 ? -change : 0;
    const seedEnd = momentum + period;
    if (i <= seedEnd) {
      state.up += up;
      state.down += down;
      if (i < seedEnd) return null;
      state.up /= period;
      state.down /= period;
    } else {
      state.up = (state.up * (period - 1) + up) / period;
      state.down = (state.down * (period - 1) + down) / period;
    }
    return { value: state.down === 0 ? 100 : 100 - 100 / (1 + state.up / state.down) };
  }
}

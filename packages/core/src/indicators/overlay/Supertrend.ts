import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam, getNumberParam } from '../params.js';

/** The average range so far (its first `period` ranges summed, then smoothed), and the bar before's bands and line. */
interface Bands {
  atr: number;
  upper: number;
  lower: number;
  line: number;
}

interface Settings {
  period: number;
  multiplier: number;
}

export class SupertrendIndicator extends RunningIndicator<Bands, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'supertrend',
    name: 'Supertrend',
    placement: 'overlay' as const,
    defaultConfig: { period: 10, multiplier: 3 },
    inputs: { period: { kind: 'int', min: 1 }, multiplier: { kind: 'number', min: 0.1, step: 0.1 } },
    shortName: 'Supertrend',
    plots: [{ key: 'value', title: 'Supertrend', color: 0, tone: { field: 'trend' }, downColor: 1 }],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { period: getIntParam(config, 'period', 10, 1), multiplier: getNumberParam(config, 'multiplier', 3) };
  }

  protected begin(): Bands {
    return { atr: 0, upper: 0, lower: 0, line: 0 };
  }

  protected step(state: Bands, data: DataSeries, i: number, { period, multiplier }: Settings): IndicatorValue | null {
    const range = i === 0
      ? data[0].high - data[0].low
      : Math.max(data[i].high - data[i].low, Math.abs(data[i].high - data[i - 1].close), Math.abs(data[i].low - data[i - 1].close));
    if (i < period) {
      state.atr += range;
      if (i < period - 1) return null;
      state.atr /= period;
    } else {
      state.atr = (state.atr * (period - 1) + range) / period;
    }

    const hl2 = (data[i].high + data[i].low) / 2;
    const basicUpper = hl2 + multiplier * state.atr;
    const basicLower = hl2 - multiplier * state.atr;

    // The first bar has none before it (a period of 1): its own close stands in.
    const prevClose = data[Math.max(0, i - 1)].close;
    const upper = (basicUpper < state.upper || prevClose > state.upper) ? basicUpper : state.upper;
    const lower = (basicLower > state.lower || prevClose < state.lower) ? basicLower : state.lower;

    const line = state.line === state.upper
      ? (data[i].close <= upper ? upper : lower)
      : (data[i].close >= lower ? lower : upper);

    state.upper = upper;
    state.lower = lower;
    state.line = line;
    return { value: line, trend: line === lower ? 1 : -1 };
  }
}

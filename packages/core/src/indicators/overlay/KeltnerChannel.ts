import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam, getNumberParam } from '../params.js';

/** The average of the closes so far, and the average range: its first `atrPeriod` ranges summed, then smoothed. */
interface Channel {
  ema: number;
  atr: number;
}

interface Settings {
  emaPeriod: number;
  atrPeriod: number;
  mult: number;
}

export class KeltnerChannelIndicator extends RunningIndicator<Channel, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'keltner',
    name: 'Keltner Channel',
    placement: 'overlay' as const,
    defaultConfig: { emaPeriod: 20, atrPeriod: 10, multiplier: 1.5 },
    inputs: { emaPeriod: { kind: 'int', min: 1 }, atrPeriod: { kind: 'int', min: 1 }, multiplier: { kind: 'number', min: 0.1, step: 0.1 } },
    shortName: 'KC',
    fills: [{ between: ['upper', 'lower'], color: 0, opacity: 0.08 }],
    plots: [
      { key: 'upper', title: 'Upper', color: 0 },
      { key: 'middle', title: 'Basis', color: 1 },
      { key: 'lower', title: 'Lower', color: 0 },
    ],
  };

  protected settings(config: IndicatorConfig): Settings {
    return {
      emaPeriod: getIntParam(config, 'emaPeriod', 20, 1),
      atrPeriod: getIntParam(config, 'atrPeriod', 10, 1),
      mult: getNumberParam(config, 'multiplier', 1.5),
    };
  }

  protected begin(): Channel {
    return { ema: 0, atr: 0 };
  }

  protected step(state: Channel, data: DataSeries, i: number, { emaPeriod, atrPeriod, mult }: Settings): IndicatorValue | null {
    state.ema = i === 0 ? data[0].close : (data[i].close - state.ema) * (2 / (emaPeriod + 1)) + state.ema;
    const range = i === 0
      ? data[0].high - data[0].low
      : Math.max(data[i].high - data[i].low, Math.abs(data[i].high - data[i - 1].close), Math.abs(data[i].low - data[i - 1].close));

    // The first point is at the longer of the two lengths, and the range is smoothed from the bar after it.
    const start = Math.max(emaPeriod, atrPeriod) - 1;
    if (i < atrPeriod) {
      state.atr += range;
      if (i === atrPeriod - 1) state.atr /= atrPeriod;
    } else if (i > start) {
      state.atr = (state.atr * (atrPeriod - 1) + range) / atrPeriod;
    }
    if (i < start) return null;
    return { middle: state.ema, upper: state.ema + mult * state.atr, lower: state.ema - mult * state.atr };
  }
}

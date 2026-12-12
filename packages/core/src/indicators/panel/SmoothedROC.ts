import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { emaNext, smoothing, type Num, type Smoothing } from '../math.js';

/** The average so far, and its values at the last `roc` bars, the oldest first. */
interface Smoothed {
  ema: Smoothing;
  past: Num[];
}

interface Settings {
  ema: number;
  roc: number;
}

/**
 * Smoothed Rate of Change: the percent change of an EMA of the close over
 * `roc` bars, (EMA − EMA `roc` bars ago) / EMA `roc` bars ago × 100. A rate of
 * change with less noise; its turns and zero crossings mark the trend's.
 */
export class SmoothedROCIndicator extends RunningIndicator<Smoothed, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'sroc',
    name: 'Smoothed Rate of Change',
    placement: 'panel',
    defaultConfig: { ema: 13, roc: 21 },
    inputs: { ema: { kind: 'int', min: 1 }, roc: { kind: 'int', min: 1 } },
    shortName: 'S-ROC',
    plots: [{ key: 'value', title: 'S-ROC', color: 0 }],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { ema: getIntParam(config, 'ema', 13, 1), roc: getIntParam(config, 'roc', 21, 1) };
  }

  protected begin(): Smoothed {
    return { ema: smoothing(), past: [] };
  }

  protected step(state: Smoothed, data: DataSeries, i: number, { ema, roc }: Settings): IndicatorValue | null {
    const v = emaNext(state.ema, data[i].close, ema);
    const before = state.past.length === roc ? state.past[0] : undefined;
    state.past.push(v);
    if (state.past.length > roc) state.past.shift();
    return v !== undefined && before !== undefined && before !== 0 ? { value: ((v - before) / Math.abs(before)) * 100 } : null;
  }
}

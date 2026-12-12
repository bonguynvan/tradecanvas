import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** The smoothed place of the price in its range, and the transform of it. */
interface Transform {
  value: number;
  fisher: number;
}

/**
 * Fisher Transform (John Ehlers) — maps price into a roughly Gaussian
 * distribution so turning points stand out as sharp peaks. Plotted with a
 * one-bar lagged trigger line; the Fisher crossing its trigger flags reversals.
 * Zero-centered, auto-scaled.
 */
export class FisherTransformIndicator extends RunningIndicator<Transform, number> {
  descriptor: IndicatorDescriptor = {
    id: 'fisher',
    name: 'Fisher Transform',
    placement: 'panel' as const,
    defaultConfig: { period: 9 },
    inputs: { period: { kind: 'int', min: 1 } },
    shortName: 'Fisher',
    plots: [
      { key: 'value', title: 'Fisher', color: 0 },
      { key: 'trigger', title: 'Trigger', color: 1 },
    ],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): number {
    return getIntParam(config, 'period', 9, 1);
  }

  protected begin(): Transform {
    return { value: 0, fisher: 0 };
  }

  protected step(state: Transform, data: DataSeries, i: number, period: number): IndicatorValue | null {
    if (i < period - 1) return null;
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      const mid = (data[j].high + data[j].low) / 2;
      if (mid > hh) hh = mid;
      if (mid < ll) ll = mid;
    }
    const raw = hh - ll > 0 ? (2 * ((data[i].high + data[i].low) / 2 - ll)) / (hh - ll) - 1 : 0;
    state.value = Math.max(-0.999, Math.min(0.999, 0.33 * raw + 0.67 * state.value));
    const trigger = state.fisher;
    state.fisher = 0.5 * Math.log((1 + state.value) / (1 - state.value)) + 0.5 * state.fisher;
    return { value: state.fisher, trigger };
  }
}

import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** The average so far; none before the second bar. */
interface Average {
  ema: number | undefined;
}

/**
 * Elder's Force Index — combines price direction, extent, and volume into a
 * single oscillator around zero. Raw force = (close − prevClose) · volume,
 * then EMA-smoothed (default 13). Above zero = bulls in control, below = bears;
 * the magnitude reflects conviction. Zero-line reference, auto-scaled.
 */
export class ForceIndexIndicator extends RunningIndicator<Average, number> {
  descriptor: IndicatorDescriptor = {
    id: 'fi',
    name: 'Force Index',
    placement: 'panel' as const,
    defaultConfig: { period: 13 },
    inputs: { period: { kind: 'int', min: 1 } },
    shortName: 'EFI',
    plots: [{ key: 'value', title: 'EFI', color: 0 }],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): number {
    return getIntParam(config, 'period', 13, 1);
  }

  protected begin(): Average {
    return { ema: undefined };
  }

  protected step(state: Average, data: DataSeries, i: number, period: number): IndicatorValue | null {
    if (i === 0) return null;
    const k = 2 / (period + 1);
    const raw = (data[i].close - data[i - 1].close) * data[i].volume;
    state.ema = state.ema === undefined ? raw : raw * k + state.ema * (1 - k);
    // Let the EMA seed over `period` bars before emitting.
    return i >= period ? { value: state.ema } : null;
  }
}

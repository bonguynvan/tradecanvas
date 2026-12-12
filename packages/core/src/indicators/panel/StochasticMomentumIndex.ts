import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { emaNext, highAt, lowAt, smoothing, type Smoothing } from '../math.js';

/** The distance from the middle of the range and the range, each averaged twice, and the signal's average. */
interface Averages {
  distance: Smoothing;
  distanceTwice: Smoothing;
  range: Smoothing;
  rangeTwice: Smoothing;
  signal: Smoothing;
}

interface Settings {
  period: number;
  smooth: number;
  signal: number;
}

/**
 * Stochastic Momentum Index (Blau): where the close sits against the middle
 * of the `period` bars' range, double-smoothed, in percent of half the range
 * (−100 to 100), with a signal line.
 */
export class StochasticMomentumIndexIndicator extends RunningIndicator<Averages, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'smi',
    name: 'Stochastic Momentum Index',
    placement: 'panel',
    defaultConfig: { period: 10, smooth: 3, signal: 3 },
    shortName: 'SMI',
    inputs: { period: { kind: 'int', min: 1 }, smooth: { kind: 'int', min: 1 }, signal: { kind: 'int', min: 1 } },
    plots: [
      { key: 'smi', title: 'SMI', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
    levels: [40, -40],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { period: getIntParam(config, 'period', 10, 1), smooth: getIntParam(config, 'smooth', 3, 1), signal: getIntParam(config, 'signal', 3, 1) };
  }

  protected begin(): Averages {
    return { distance: smoothing(), distanceTwice: smoothing(), range: smoothing(), rangeTwice: smoothing(), signal: smoothing() };
  }

  protected step(state: Averages, data: DataSeries, i: number, { period, smooth, signal }: Settings): IndicatorValue | null {
    const hh = highAt(data, i, period);
    const ll = lowAt(data, i, period);
    const whole = hh !== undefined && ll !== undefined;
    const d = emaNext(state.distanceTwice, emaNext(state.distance, whole ? data[i].close - (hh + ll) / 2 : undefined, smooth), smooth);
    const r = emaNext(state.rangeTwice, emaNext(state.range, whole ? hh - ll : undefined, smooth), smooth);
    const half = r === undefined ? undefined : r / 2;
    const smi = d === undefined || half === undefined ? undefined : half === 0 ? 0 : Math.max(-100, Math.min(100, (100 * d) / half));
    const line = emaNext(state.signal, smi, signal);
    if (smi === undefined) return null;
    return line === undefined ? { smi } : { smi, signal: line };
  }
}

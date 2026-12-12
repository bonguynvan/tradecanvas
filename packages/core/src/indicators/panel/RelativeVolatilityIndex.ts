import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { emaNext, smoothing, type Num, type Smoothing } from '../math.js';

/** The deviation on the bars that rose and on those that fell, each averaged. */
interface Averages {
  up: Smoothing;
  down: Smoothing;
}

interface Settings {
  period: number;
  smooth: number;
}

/** The closes' standard deviation over the `period` bars ending at `i`, as `stdevOf` gives it; none before there are as many. */
function deviationAt(data: DataSeries, i: number, period: number): Num {
  if (i < period - 1) return undefined;
  let sum = 0;
  let sumSq = 0;
  for (let j = i - period + 1; j <= i; j++) {
    const v = data[j].close;
    sum += v;
    sumSq += v * v;
  }
  const mean = sum / period;
  return Math.sqrt(Math.max(0, sumSq / period - mean * mean));
}

/**
 * Relative Volatility Index (Dorsey): an RSI of volatility. The standard
 * deviation of the closes counts up on a rising close and down on a falling
 * one; the share that came on rises, smoothed, in percent.
 */
export class RelativeVolatilityIndexIndicator extends RunningIndicator<Averages, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'rvix',
    name: 'Relative Volatility Index',
    placement: 'panel',
    defaultConfig: { period: 10, smooth: 14 },
    shortName: 'RVI (vol)',
    inputs: { period: { kind: 'int', min: 2 }, smooth: { kind: 'int', min: 1 } },
    plots: [{ key: 'value', title: 'RVI', color: 0 }],
    levels: [80, 50, 20],
    scale: { min: 0, max: 100 },
  };

  protected settings(config: IndicatorConfig): Settings {
    return { period: getIntParam(config, 'period', 10, 2), smooth: getIntParam(config, 'smooth', 14, 1) };
  }

  protected begin(): Averages {
    return { up: smoothing(), down: smoothing() };
  }

  protected step(state: Averages, data: DataSeries, i: number, { period, smooth }: Settings): IndicatorValue | null {
    const sd = i === 0 ? undefined : deviationAt(data, i, period);
    const up = emaNext(state.up, sd === undefined ? undefined : data[i].close > data[i - 1].close ? sd : 0, smooth);
    const down = emaNext(state.down, sd === undefined ? undefined : data[i].close < data[i - 1].close ? sd : 0, smooth);
    if (up === undefined || down === undefined) return null;
    return { value: up + down === 0 ? 50 : (100 * up) / (up + down) };
  }
}

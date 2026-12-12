import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/**
 * The range and the two moves, summed over their first `period` bars and
 * smoothed after; the DX values summed till there are `period` of them, and
 * their average after.
 */
interface Movement {
  range: number;
  plus: number;
  minus: number;
  dxSum: number;
  adx: number;
}

export class ADXIndicator extends RunningIndicator<Movement, number> {
  descriptor: IndicatorDescriptor = {
    id: 'adx',
    name: 'Average Directional Index',
    placement: 'panel' as const,
    defaultConfig: { period: 14 },
    inputs: { period: { kind: 'int', min: 1 } },
    shortName: 'ADX',
    plots: [
      { key: 'adx', title: 'ADX', color: 0 },
      { key: 'plusDI', title: '+DI', color: 1 },
      { key: 'minusDI', title: '−DI', color: 2 },
    ],
    scale: { min: 0 },
  };

  protected settings(config: IndicatorConfig): number {
    return getIntParam(config, 'period', 14, 1);
  }

  protected begin(): Movement {
    return { range: 0, plus: 0, minus: 0, dxSum: 0, adx: 0 };
  }

  protected step(state: Movement, data: DataSeries, i: number, period: number): IndicatorValue | null {
    if (i === 0) return null;
    const range = Math.max(data[i].high - data[i].low, Math.abs(data[i].high - data[i - 1].close), Math.abs(data[i].low - data[i - 1].close));
    const upMove = data[i].high - data[i - 1].high;
    const downMove = data[i - 1].low - data[i].low;
    const plus = upMove > downMove && upMove > 0 ? upMove : 0;
    const minus = downMove > upMove && downMove > 0 ? downMove : 0;

    if (i <= period) {
      state.range += range;
      state.plus += plus;
      state.minus += minus;
      return null;
    }
    // The first point is made of the sums as they are: smoothing starts with the bar after it.
    if (i > period + 1) {
      state.range = state.range - state.range / period + range;
      state.plus = state.plus - state.plus / period + plus;
      state.minus = state.minus - state.minus / period + minus;
    }

    const plusDI = state.range !== 0 ? (state.plus / state.range) * 100 : 0;
    const minusDI = state.range !== 0 ? (state.minus / state.range) * 100 : 0;
    const diSum = plusDI + minusDI;
    const dx = diSum !== 0 ? Math.abs(plusDI - minusDI) / diSum * 100 : 0;

    // ADX = smoothed DX: the average of its first `period` values, at the bar of the last of them.
    const first = 2 * period;
    if (i < first) state.dxSum += dx;
    else if (i === first) state.adx = (state.dxSum + dx) / period;
    else state.adx = (state.adx * (period - 1) + dx) / period;

    // Nothing is drawn of a series too short for the ADX itself.
    if (data.length < first) return null;
    return i < first ? { plusDI, minusDI, dx } : { plusDI, minusDI, dx, adx: state.adx };
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    // The bar that makes the series long enough gives the bars before it their points too.
    const had = prev.series?.length ?? 0;
    return had >= 2 * this.settings(config) ? super.update(data, config, prev, from) : null;
  }
}

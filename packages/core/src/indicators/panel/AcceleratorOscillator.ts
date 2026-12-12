import type { IndicatorDescriptor, DataSeries, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { WindowIndicator } from '../WindowIndicator.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';

/**
 * Accelerator Oscillator (Bill Williams) — measures the acceleration or
 * deceleration of the current market driving force. It leads the Awesome
 * Oscillator: a change in momentum shows here before price reacts.
 *
 * AO = SMA(median, 5) − SMA(median, 34),  median = (high + low) / 2
 * AC = AO − SMA(AO, 5)
 *
 * Drawn as a histogram in the up colour when the bar is higher than the
 * previous one (accelerating up), the down colour when lower. `up` is 1 on
 * an up bar, 0 otherwise.
 */
/**
 * The bars before a bar its point is made of: 33 for the slow average of the bar's own Awesome
 * Oscillator, 4 for the oscillators averaged with it, and 1 for the point before, which says
 * whether it rose.
 */
const REACH = 38;

export class AcceleratorOscillatorIndicator extends WindowIndicator {
  descriptor: IndicatorDescriptor = {
    id: 'ac',
    name: 'Accelerator Oscillator',
    placement: 'panel' as const,
    defaultConfig: {},
    shortName: 'AC',
    plots: [{ key: 'value', title: 'AC', color: 0, kind: 'histogram', tone: { field: 'up' }, downColor: 1 }],
  };

  /** See `REACH`. */
  protected reach(): number {
    return REACH;
  }

  calculate(data: DataSeries): IndicatorOutput {
    const values = new IndicatorValueMap();
    const series: (IndicatorValue | null)[] = new Array(data.length).fill(null);
    const n = data.length;
    if (n < 38) return { values, series };

    const median = data.map((b) => (b.high + b.low) / 2);
    const ao: (number | undefined)[] = new Array(n).fill(undefined);
    for (let i = 33; i < n; i++) {
      ao[i] = sma(median, i, 5) - sma(median, i, 34);
    }

    let prev: number | undefined;
    for (let i = 33 + 4; i < n; i++) {
      let s = 0;
      for (let j = i - 4; j <= i; j++) s += ao[j]!;
      const ac = ao[i]! - s / 5;
      const rising = prev === undefined ? ac >= 0 : ac >= prev;
      prev = ac;
      const val: IndicatorValue = { value: ac, up: rising ? 1 : 0 };
      values.set(data[i].time, val);
      series[i] = val;
    }
    return { values, series };
  }
}

/** SMA of `src` ending at index `i`, window `period` (caller guarantees i ≥ period − 1). */
function sma(src: number[], i: number, period: number): number {
  let sum = 0;
  for (let j = i - period + 1; j <= i; j++) sum += src[j];
  return sum / period;
}

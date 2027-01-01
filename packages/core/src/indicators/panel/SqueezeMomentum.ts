import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { TC_PALETTE } from '@tradecanvas/commons';
import { WindowIndicator } from '../WindowIndicator.js';
import { getIntParam, getNumberParam } from '../params.js';
import { closeMeanAt, closeStatsAt, highAt, lowAt, outputOf, trueRangeAt } from '../math.js';

/** The colours the momentum is drawn in, by their place in the style. */
const ABOVE_RISING = 0;
const ABOVE_FALLING = 1;
const BELOW_FALLING = 2;
const BELOW_RISING = 3;
/** How much of its colour a bar keeps as the momentum wanes, as `#rrggbb` takes it. */
const WANING = '99';

/** The average true range of the `period` bars ending at `i`, a plain mean. */
function meanRangeAt(data: DataSeries, i: number, period: number): number {
  let sum = 0;
  for (let j = i - period + 1; j <= i; j++) sum += trueRangeAt(data, j);
  return sum / period;
}

/** Where the least-squares line through the `period` values ending at `i` is at its end. */
function lineEndAt(values: readonly number[], i: number, period: number): number {
  const middle = (period - 1) / 2;
  let sum = 0;
  let along = 0;
  let spread = 0;
  for (let k = 0; k < period; k++) {
    const v = values[i - period + 1 + k];
    sum += v;
    along += (k - middle) * v;
    spread += (k - middle) * (k - middle);
  }
  return sum / period + (along / spread) * middle;
}

/**
 * Squeeze Momentum (after John Carter's TTM Squeeze). The squeeze is on
 * while the Bollinger Bands (`stdDev` deviations) lie inside the Keltner
 * Channel (`mult` average true ranges), both about the same `period`-bar
 * average: a market gone quiet, which a wide move often follows. A dot on
 * the zero line says so at each bar.
 *
 * The histogram is the way the price leans: the close less the mean of the
 * middle of its `period`-bar range and its average, as the end of a line
 * fitted through the last `period` of those. Strong while it grows away from
 * zero, faint as it comes back.
 */
export class SqueezeMomentumIndicator extends WindowIndicator {
  descriptor: IndicatorDescriptor = {
    id: 'squeeze',
    name: 'Squeeze Momentum',
    placement: 'panel',
    defaultConfig: { period: 20, stdDev: 2, mult: 1.5 },
    inputs: { period: { kind: 'int', min: 2 }, stdDev: { kind: 'number', min: 0.1, step: 0.1 }, mult: { kind: 'number', min: 0.1, step: 0.1 } },
    shortName: 'SQZ',
    plots: [
      { key: 'value', title: 'Momentum', color: ABOVE_RISING, kind: 'histogram', colorBy: 'shade' },
      { key: 'on', title: 'Squeeze on', color: 4, kind: 'markers' },
      { key: 'off', title: 'Squeeze off', color: 5, kind: 'markers' },
    ],
    scale: { zero: true },
    defaultStyle: {
      colors: [TC_PALETTE.up, TC_PALETTE.up + WANING, TC_PALETTE.down, TC_PALETTE.down + WANING, TC_PALETTE.ochre, TC_PALETTE.neutral],
    },
  };

  /** A fitted line of `period` values, each of `period` bars, and the value before it, which says whether it rose. */
  protected reach(config: IndicatorConfig): number {
    return 2 * getIntParam(config, 'period', 20, 2) - 1;
  }

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const period = getIntParam(config, 'period', 20, 2);
    const deviations = getNumberParam(config, 'stdDev', 2);
    const ranges = getNumberParam(config, 'mult', 1.5);
    const points: (IndicatorValue | null)[] = new Array(data.length).fill(null);
    const lean: number[] = new Array(data.length).fill(0);
    let before: number | undefined;
    for (let i = period - 1; i < data.length; i++) {
      const middle = (highAt(data, i, period)! + lowAt(data, i, period)!) / 2;
      lean[i] = data[i].close - (middle + closeMeanAt(data, i, period)!) / 2;
      if (i < 2 * period - 2) continue;
      const value = lineEndAt(lean, i, period);
      const rising = before === undefined || value >= before;
      before = value;
      const shade = value >= 0 ? (rising ? ABOVE_RISING : ABOVE_FALLING) : rising ? BELOW_RISING : BELOW_FALLING;
      // Both bands are about the same average: the narrower lies inside the wider.
      const squeezed = deviations * closeStatsAt(data, i, period)!.sd < ranges * meanRangeAt(data, i, period);
      points[i] = squeezed ? { value, shade, on: 0 } : { value, shade, off: 0 };
    }
    return outputOf(data, points);
  }
}

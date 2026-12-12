import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue, IndicatorPlot } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { emaNext, smoothing, type Smoothing } from '../math.js';

const SHORT = [3, 5, 8, 10, 12, 15];
const LONG = [30, 35, 40, 45, 50, 60];

/** Each average's length and the key of its line, the short ones first: made once, not at every bar. */
const LINES = [...SHORT.map((length) => ({ length, key: `s${length}` })), ...LONG.map((length) => ({ length, key: `l${length}` }))];

/**
 * Guppy Multiple Moving Average: six short EMAs (traders) and six long ones
 * (investors). A trend shows as the two groups apart, each fanned out.
 */
export class GuppyMMAIndicator extends RunningIndicator<Smoothing[]> {
  descriptor: IndicatorDescriptor = {
    id: 'gmma',
    name: 'Guppy Multiple Moving Average',
    placement: 'overlay',
    defaultConfig: {},
    shortName: 'GMMA',
    plots: [
      ...SHORT.map((p): IndicatorPlot => ({ key: `s${p}`, title: `EMA ${p}`, color: 0 })),
      ...LONG.map((p): IndicatorPlot => ({ key: `l${p}`, title: `EMA ${p}`, color: 1 })),
    ],
  };

  protected settings(config: IndicatorConfig): IndicatorConfig {
    return config;
  }

  protected begin(): Smoothing[] {
    return LINES.map(smoothing);
  }

  protected step(state: Smoothing[], data: DataSeries, i: number): IndicatorValue | null {
    const point: IndicatorValue = {};
    let any = false;
    for (let k = 0; k < LINES.length; k++) {
      const value = emaNext(state[k], data[i].close, LINES[k].length);
      if (value !== undefined) {
        point[LINES[k].key] = value;
        any = true;
      }
    }
    return any ? point : null;
  }
}

import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { WindowIndicator } from '../WindowIndicator.js';
import { getIntParam, getNumberParam } from '../params.js';
import { closes, emaOf, outputOf, smaOf } from '../math.js';

/** Moving Average Ribbon: four moving averages of the close, simple or (`exponential: 1`) exponential. */
/** The four averages: their parameters, and the lengths they default to. */
const LINES = [['ma1', 20], ['ma2', 50], ['ma3', 100], ['ma4', 200]] as const;

export class MARibbonIndicator extends WindowIndicator {
  descriptor: IndicatorDescriptor = {
    id: 'maribbon',
    name: 'Moving Average Ribbon',
    placement: 'overlay',
    defaultConfig: { ma1: 20, ma2: 50, ma3: 100, ma4: 200, exponential: 0 },
    shortName: 'MA Ribbon',
    inputs: { ma1: { kind: 'int', min: 1 }, ma2: { kind: 'int', min: 1 }, ma3: { kind: 'int', min: 1 }, ma4: { kind: 'int', min: 1 }, exponential: { kind: 'int', min: 0, max: 1 } },
    plots: [
      { key: 'ma1', title: 'MA 1', color: 0 },
      { key: 'ma2', title: 'MA 2', color: 1 },
      { key: 'ma3', title: 'MA 3', color: 2 },
      { key: 'ma4', title: 'MA 4', color: 3 },
    ],
  };

  /** The longest average's bars; none when exponential, made of every bar before. */
  protected reach(config: IndicatorConfig): number | undefined {
    if (getNumberParam(config, 'exponential', 0) >= 1) return undefined;
    return Math.max(...LINES.map(([key, fallback]) => getIntParam(config, key, fallback, 1))) - 1;
  }

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const average = getNumberParam(config, 'exponential', 0) >= 1 ? emaOf : smaOf;
    const src = closes(data);
    const lines = LINES.map(([key, fallback]) => [key, average(src, getIntParam(config, key, fallback, 1))] as const);
    const points: (IndicatorValue | null)[] = data.map((_, i) => {
      const point: IndicatorValue = {};
      let any = false;
      for (const [key, values] of lines) {
        if (values[i] !== undefined) {
          point[key] = values[i];
          any = true;
        }
      }
      return any ? point : null;
    });
    return outputOf(data, points);
  }
}

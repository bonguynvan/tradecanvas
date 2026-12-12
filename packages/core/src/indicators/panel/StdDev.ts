import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { WindowIndicator } from '../WindowIndicator.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';
import { getIntParam } from '../params.js';

export class StdDevIndicator extends WindowIndicator {
  descriptor: IndicatorDescriptor = {
    id: 'stddev',
    name: 'Standard Deviation',
    placement: 'panel' as const,
    defaultConfig: { period: 20, source: 'close' },
    shortName: 'StdDev',
    inputs: { source: { source: true }, period: { kind: 'int', min: 1 } },
    plots: [{ key: 'value', title: 'StdDev', color: 0 }],
  };

  /** The bar and the `period - 1` before it. */
  protected reach(config: IndicatorConfig): number {
    return getIntParam(config, 'period', 20, 1) - 1;
  }

  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    const period = getIntParam(config, 'period', 20, 1);
    const values = new IndicatorValueMap();
    const series: (IndicatorValue | null)[] = new Array(data.length).fill(null);

    for (let i = period - 1; i < data.length; i++) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += data[j].close;
      const mean = sum / period;
      let variance = 0;
      for (let j = i - period + 1; j <= i; j++) {
        const d = data[j].close - mean;
        variance += d * d;
      }
      const val: IndicatorValue = { value: Math.sqrt(variance / period) };
      values.set(data[i].time, val);
      series[i] = val;
    }
    return { values, series };
  }
}

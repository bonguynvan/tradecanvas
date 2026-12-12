import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { WindowIndicator } from '../WindowIndicator.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';
import { getIntParam } from '../params.js';

export class CMFIndicator extends WindowIndicator {
  descriptor: IndicatorDescriptor = {
    id: 'cmf',
    name: 'Chaikin Money Flow',
    placement: 'panel' as const,
    defaultConfig: { period: 20 },
    inputs: { period: { kind: 'int', min: 1 } },
    shortName: 'CMF',
    plots: [{ key: 'value', title: 'CMF', color: 0, kind: 'histogram', tone: 'sign', downColor: 1 }],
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
      let mfvSum = 0, volSum = 0;
      for (let j = i - period + 1; j <= i; j++) {
        const hl = data[j].high - data[j].low;
        const mfm = hl === 0 ? 0 : ((data[j].close - data[j].low) - (data[j].high - data[j].close)) / hl;
        mfvSum += mfm * data[j].volume;
        volSum += data[j].volume;
      }
      const val: IndicatorValue = { value: volSum === 0 ? 0 : mfvSum / volSum };
      values.set(data[i].time, val);
      series[i] = val;
    }
    return { values, series };
  }
}

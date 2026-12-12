import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';

/** The total so far. */
interface Total {
  ad: number;
}

export class AccumulationDistributionIndicator extends RunningIndicator<Total> {
  descriptor: IndicatorDescriptor = {
    id: 'ad',
    name: 'Accumulation/Distribution',
    placement: 'panel' as const,
    defaultConfig: {},
    shortName: 'A/D',
    plots: [{ key: 'value', title: 'A/D', color: 0 }],
  };

  protected settings(config: IndicatorConfig): IndicatorConfig {
    return config;
  }

  protected begin(): Total {
    return { ad: 0 };
  }

  protected step(state: Total, data: DataSeries, i: number): IndicatorValue {
    const hl = data[i].high - data[i].low;
    const mfm = hl === 0 ? 0 : ((data[i].close - data[i].low) - (data[i].high - data[i].close)) / hl;
    state.ad += mfm * data[i].volume;
    return { value: state.ad };
  }
}

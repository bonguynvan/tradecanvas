import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';

/** The total so far. */
interface Total {
  pvt: number;
}

/**
 * Price Volume Trend (PVT) — a cumulative volume line like OBV, but each bar's
 * volume is scaled by its percent price change, so big moves carry more weight.
 * Rising PVT confirms an uptrend; divergence from price warns of weakening.
 *
 * PVT[i] = PVT[i−1] + volume[i] · (close[i] − close[i−1]) / close[i−1].
 */
export class PriceVolumeTrendIndicator extends RunningIndicator<Total> {
  descriptor: IndicatorDescriptor = {
    id: 'pvt',
    name: 'Price Volume Trend',
    placement: 'panel' as const,
    defaultConfig: {},
    shortName: 'PVT',
    plots: [{ key: 'value', title: 'PVT', color: 0 }],
  };

  protected settings(config: IndicatorConfig): IndicatorConfig {
    return config;
  }

  protected begin(): Total {
    return { pvt: 0 };
  }

  protected step(state: Total, data: DataSeries, i: number): IndicatorValue {
    // First bar seeds at 0.
    if (i === 0) return { value: 0 };
    const prevClose = data[i - 1].close;
    if (prevClose !== 0) state.pvt += (data[i].volume * (data[i].close - prevClose)) / prevClose;
    return { value: state.pvt };
  }
}

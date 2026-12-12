import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';

/** The total so far. */
interface Total {
  wad: number;
}

/**
 * Williams Accumulation/Distribution (Larry Williams) — a cumulative line that
 * adds the move from the "true range low" on up-closes and subtracts the move
 * from the "true range high" on down-closes. Divergence between WAD and price
 * signals accumulation or distribution ahead of a turn.
 */
export class WilliamsADIndicator extends RunningIndicator<Total> {
  descriptor: IndicatorDescriptor = {
    id: 'wad',
    name: 'Williams A/D',
    placement: 'panel' as const,
    defaultConfig: {},
    shortName: 'WAD',
    plots: [{ key: 'value', title: 'WAD', color: 0 }],
  };

  protected settings(config: IndicatorConfig): IndicatorConfig {
    return config;
  }

  protected begin(): Total {
    return { wad: 0 };
  }

  protected step(state: Total, data: DataSeries, i: number): IndicatorValue {
    if (i === 0) return { value: 0 };
    const pc = data[i - 1].close;
    const close = data[i].close;
    if (close > pc) state.wad += close - Math.min(data[i].low, pc);
    else if (close < pc) state.wad += close - Math.max(data[i].high, pc);
    return { value: state.wad };
  }
}

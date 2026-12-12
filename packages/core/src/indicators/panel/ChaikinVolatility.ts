import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { keepRecent, recent, type Recent } from '../math.js';

/** The range's average, and its values at the last `roc` bars. */
interface Ranges {
  ema: number;
  past: Recent<number>;
}

interface Settings {
  ema: number;
  roc: number;
}

/**
 * Chaikin Volatility — the percent rate of change of an EMA of the high-low
 * range. Rising = the trading range is expanding (often near tops/breakouts);
 * falling = contracting (often near bottoms/consolidation). Zero-centered.
 *
 * CV = (EMA(range, n) − EMA(range, n)[i − roc]) / EMA(range, n)[i − roc] · 100
 */
export class ChaikinVolatilityIndicator extends RunningIndicator<Ranges, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'chaikinvol',
    name: 'Chaikin Volatility',
    placement: 'panel' as const,
    defaultConfig: { ema: 10, roc: 10 },
    inputs: { ema: { kind: 'int', min: 1 }, roc: { kind: 'int', min: 1 } },
    shortName: 'CV',
    plots: [{ key: 'value', title: 'CV', color: 0 }],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { ema: getIntParam(config, 'ema', 10, 1), roc: getIntParam(config, 'roc', 10, 1) };
  }

  protected begin(): Ranges {
    return { ema: 0, past: recent() };
  }

  protected step(state: Ranges, data: DataSeries, i: number, { ema, roc }: Settings): IndicatorValue | null {
    const k = 2 / (ema + 1);
    const range = data[i].high - data[i].low;
    state.ema = i === 0 ? range : range * k + state.ema * (1 - k);
    // The average `roc` bars back, once there is one.
    const base = keepRecent(state.past, state.ema, roc);
    if (i < ema + roc || base === undefined) return null;
    return { value: base !== 0 ? ((state.ema - base) / base) * 100 : 0 };
  }
}

import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { keepRecent, recent, type Recent } from '../math.js';

/** The range's two averages, the ratios of the last `sum` bars and their total; no average before the first bar. */
interface Ranges {
  ema1: number | undefined;
  ema2: number | undefined;
  past: Recent<number>;
  total: number;
}

interface Settings {
  ema: number;
  sum: number;
}

/**
 * Mass Index (Donald Dorsey) — flags reversals by watching the high-low range
 * widen and contract. A "reversal bulge" forms when the index rises above 27
 * then falls back below 26.5. MI = Σ(EMA(range) / EMA(EMA(range))) over 25 bars.
 */
export class MassIndexIndicator extends RunningIndicator<Ranges, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'massindex',
    name: 'Mass Index',
    placement: 'panel' as const,
    defaultConfig: { ema: 9, sum: 25 },
    inputs: { ema: { kind: 'int', min: 1 }, sum: { kind: 'int', min: 1 } },
    shortName: 'Mass',
    plots: [{ key: 'value', title: 'Mass', color: 0 }],
    levels: [26.5, 27],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { ema: getIntParam(config, 'ema', 9, 1), sum: getIntParam(config, 'sum', 25, 1) };
  }

  protected begin(): Ranges {
    return { ema1: undefined, ema2: undefined, past: recent(), total: 0 };
  }

  protected step(state: Ranges, data: DataSeries, i: number, { ema, sum }: Settings): IndicatorValue | null {
    const k = 2 / (ema + 1);
    const range = data[i].high - data[i].low;
    const ema1 = state.ema1 === undefined ? range : range * k + state.ema1 * (1 - k);
    const ema2 = state.ema2 === undefined ? ema1 : ema1 * k + state.ema2 * (1 - k);
    state.ema1 = ema1;
    state.ema2 = ema2;
    const ratio = ema2 !== 0 ? ema1 / ema2 : 1;

    state.total += ratio;
    // The ratio `sum` bars back leaves the total as this one comes in.
    const left = keepRecent(state.past, ratio, sum);
    if (left !== undefined) state.total -= left;
    return i >= ema + sum ? { value: state.total } : null;
  }
}

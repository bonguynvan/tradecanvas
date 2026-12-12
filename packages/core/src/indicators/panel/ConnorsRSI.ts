import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { keepRecent, recent, rsiNext, wilderRsi, type Recent, type WilderRsi } from '../math.js';

/** The RSI of the price, the streak of rises or falls and its RSI, and the one-bar rate of change at the last `rankPeriod` bars. */
interface Parts {
  price: WilderRsi;
  streak: number;
  streakRsi: WilderRsi;
  rocs: Recent<number>;
}

interface Settings {
  rsiPeriod: number;
  streakPeriod: number;
  rankPeriod: number;
}

/**
 * Connors RSI — a composite mean-reversion oscillator (Larry Connors) averaging
 * three 0–100 components:
 *   1. a short RSI of price (default period 3),
 *   2. an RSI of the up/down streak length (default period 2),
 *   3. the percent-rank of the 1-bar rate of change over a lookback (default 100).
 * Extreme readings (< 10 / > 90) flag oversold / overbought conditions.
 */
export class ConnorsRSIIndicator extends RunningIndicator<Parts, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'crsi',
    name: 'Connors RSI',
    placement: 'panel' as const,
    defaultConfig: { rsiPeriod: 3, streakPeriod: 2, rankPeriod: 100, source: 'close' },
    shortName: 'CRSI',
    inputs: { source: { source: true }, rsiPeriod: { kind: 'int', min: 1 }, streakPeriod: { kind: 'int', min: 1 }, rankPeriod: { kind: 'int', min: 1 } },
    plots: [{ key: 'value', title: 'CRSI', color: 0 }],
    scale: { min: 0, max: 100 },
    levels: [10, 90],
  };

  protected settings(config: IndicatorConfig): Settings {
    return {
      rsiPeriod: getIntParam(config, 'rsiPeriod', 3, 1),
      streakPeriod: getIntParam(config, 'streakPeriod', 2, 1),
      rankPeriod: getIntParam(config, 'rankPeriod', 100, 1),
    };
  }

  protected begin(): Parts {
    return { price: wilderRsi(), streak: 0, streakRsi: wilderRsi(), rocs: recent() };
  }

  protected step(state: Parts, data: DataSeries, i: number, { rsiPeriod, streakPeriod, rankPeriod }: Settings): IndicatorValue | null {
    const close = data[i].close;
    const before = i === 0 ? close : data[i - 1].close;

    // Component 1: short RSI of price.
    const priceRsi = rsiNext(state.price, close, i, rsiPeriod);

    // Component 2: RSI of the up/down streak length.
    if (close > before) state.streak = state.streak > 0 ? state.streak + 1 : 1;
    else if (close < before) state.streak = state.streak < 0 ? state.streak - 1 : -1;
    else state.streak = 0;
    const streakRsi = rsiNext(state.streakRsi, state.streak, i, streakPeriod);

    // Component 3: percent-rank of the 1-bar ROC over `rankPeriod`.
    const roc = i > 0 && before !== 0 ? ((close - before) / before) * 100 : 0;
    const earlier = state.rocs.items;
    let count = 0;
    for (let k = 0; k < earlier.length; k++) if (earlier[k] < roc) count++;
    keepRecent(state.rocs, roc, rankPeriod);

    if (i < rankPeriod + 1 || priceRsi === undefined || streakRsi === undefined) return null;
    return { value: (priceRsi + streakRsi + (count / rankPeriod) * 100) / 3 };
  }
}

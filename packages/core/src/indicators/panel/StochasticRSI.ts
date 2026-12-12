import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { keepRecent, meanOfRecent, recent, rsiNext, wilderRsi, type Num, type Recent, type WilderRsi } from '../math.js';

/** The RSI, and the last of its values, of the stochastic's and of %K's, each as many as the next line is made of. */
interface Lines {
  rsi: WilderRsi;
  rsis: Recent<Num>;
  stochs: Recent<Num>;
  ks: Recent<Num>;
}

interface Settings {
  rsiPeriod: number;
  stochPeriod: number;
  k: number;
  d: number;
}

/** Where `last`, the newest of the `period` values kept, lies between the lowest and the highest of them, 0 to 100; none while any is missing. */
function placeInRange(kept: Recent<Num>, last: Num, period: number): Num {
  const items = kept.items;
  if (items.length < period || last === undefined) return undefined;
  let ll = Infinity;
  let hh = -Infinity;
  for (let k = 0; k < period; k++) {
    const v = items[k];
    if (v === undefined) return undefined;
    if (v < ll) ll = v;
    if (v > hh) hh = v;
  }
  return hh - ll > 0 ? ((last - ll) / (hh - ll)) * 100 : 0;
}

/**
 * Stochastic RSI (Chande & Kroll) — applies the stochastic oscillator to RSI
 * rather than price, producing a far more sensitive 0–100 overbought/oversold
 * reading. %K and %D lines; reference bands at 20 / 80.
 */
export class StochasticRSIIndicator extends RunningIndicator<Lines, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'stochrsi',
    name: 'Stochastic RSI',
    placement: 'panel' as const,
    defaultConfig: { rsiPeriod: 14, stochPeriod: 14, k: 3, d: 3, source: 'close' },
    shortName: 'Stoch RSI',
    inputs: { source: { source: true }, rsiPeriod: { kind: 'int', min: 1 }, stochPeriod: { kind: 'int', min: 1 }, k: { kind: 'int', min: 1 }, d: { kind: 'int', min: 1 } },
    plots: [
      { key: 'k', title: '%K', color: 0 },
      { key: 'd', title: '%D', color: 1 },
    ],
    scale: { min: 0, max: 100 },
    levels: [20, 80],
  };

  protected settings(config: IndicatorConfig): Settings {
    return {
      rsiPeriod: getIntParam(config, 'rsiPeriod', 14, 1),
      stochPeriod: getIntParam(config, 'stochPeriod', 14, 1),
      k: getIntParam(config, 'k', 3, 1),
      d: getIntParam(config, 'd', 3, 1),
    };
  }

  protected begin(): Lines {
    return { rsi: wilderRsi(), rsis: recent(), stochs: recent(), ks: recent() };
  }

  protected step(state: Lines, data: DataSeries, i: number, settings: Settings): IndicatorValue | null {
    const rsi = rsiNext(state.rsi, data[i].close, i, settings.rsiPeriod);
    keepRecent(state.rsis, rsi, settings.stochPeriod);
    keepRecent(state.stochs, placeInRange(state.rsis, rsi, settings.stochPeriod), settings.k);
    const k = meanOfRecent(state.stochs, settings.k);
    keepRecent(state.ks, k, settings.d);
    const d = meanOfRecent(state.ks, settings.d);
    // Nothing is drawn of a series no longer than the two periods together.
    if (k === undefined || data.length <= settings.rsiPeriod + settings.stochPeriod) return null;
    return d === undefined ? { k } : { k, d };
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    // The bar that makes the series long enough may give the bar before it a point too.
    const { rsiPeriod, stochPeriod } = this.settings(config);
    return (prev.series?.length ?? 0) > rsiPeriod + stochPeriod ? super.update(data, config, prev, from) : null;
  }
}

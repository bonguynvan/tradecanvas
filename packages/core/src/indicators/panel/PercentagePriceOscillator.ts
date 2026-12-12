import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** An average as it starts: the sum and the count of its first values, then its value. */
interface Average {
  value: number | undefined;
  sum: number;
  count: number;
}

interface Averages {
  fast: Average;
  slow: Average;
  signal: Average;
}

interface Settings {
  fast: number;
  slow: number;
  signal: number;
}

const average = (): Average => ({ value: undefined, sum: 0, count: 0 });

/** `state` moved on by `v`: none till it has `period` values, their average then, an EMA after; a gap leaves it as it is. */
function next(state: Average, v: number | undefined, period: number): number | undefined {
  if (v === undefined) return undefined;
  if (state.value === undefined) {
    state.sum += v;
    state.count++;
    if (state.count === period) state.value = state.sum / period;
    return state.value;
  }
  const k = 2 / (period + 1);
  state.value = v * k + state.value * (1 - k);
  return state.value;
}

/**
 * Percentage Price Oscillator (PPO) — MACD expressed in percentage terms, so it
 * is comparable across instruments and across time regardless of price level.
 *
 * PPO = (EMA(fast) − EMA(slow)) / EMA(slow) · 100
 * Signal = EMA(PPO, signal);  Histogram = PPO − Signal.
 */
export class PercentagePriceOscillatorIndicator extends RunningIndicator<Averages, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'ppo',
    name: 'Percentage Price Oscillator',
    placement: 'panel' as const,
    defaultConfig: { fast: 12, slow: 26, signal: 9, source: 'close' },
    shortName: 'PPO',
    inputs: { source: { source: true }, fast: { kind: 'int', min: 1 }, slow: { kind: 'int', min: 1 }, signal: { kind: 'int', min: 1 } },
    plots: [
      { key: 'hist', title: 'Histogram', color: 2, kind: 'histogram', tone: 'sign', downColor: 3 },
      { key: 'value', title: 'PPO', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { fast: getIntParam(config, 'fast', 12, 1), slow: getIntParam(config, 'slow', 26, 1), signal: getIntParam(config, 'signal', 9, 1) };
  }

  protected begin(): Averages {
    return { fast: average(), slow: average(), signal: average() };
  }

  protected step(state: Averages, data: DataSeries, i: number, settings: Settings): IndicatorValue | null {
    const fast = next(state.fast, data[i].close, settings.fast);
    const slow = next(state.slow, data[i].close, settings.slow);
    const ppo = fast === undefined || slow === undefined || slow === 0 ? undefined : ((fast - slow) / slow) * 100;
    const signal = next(state.signal, ppo, settings.signal);
    // No point at all till there is a bar past the slow length: the first then comes with the bar before it.
    if (ppo === undefined || data.length <= settings.slow) return null;
    return signal === undefined ? { value: ppo } : { value: ppo, signal, hist: ppo - signal };
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    // The bar that takes the series past the slow length gives the bar before it a point too.
    const had = prev.series?.length ?? 0;
    return had > this.settings(config).slow ? super.update(data, config, prev, from) : null;
  }
}

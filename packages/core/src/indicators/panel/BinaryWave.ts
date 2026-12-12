import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { emaNext, highAt, lowAt, smoothing, type Smoothing } from '../math.js';

/** The closes of the last `ma` bars summed, the two averages of the close, and the average of their difference. */
interface Votes {
  sum: number;
  fast: Smoothing;
  slow: Smoothing;
  signal: Smoothing;
}

interface Settings {
  ma: number;
  fast: number;
  slow: number;
  signal: number;
  roc: number;
  stoch: number;
}

const vote = (yes: boolean): number => (yes ? 1 : -1);

/**
 * Binary Wave: four trend tests, +1 when each says up and −1 when it says
 * down, added up from −4 to 4:
 * - the close above its `ma`-bar SMA;
 * - MACD (`fast`, `slow`) above its `signal` line;
 * - the `roc`-bar rate of change above 0;
 * - stochastic %K (`stoch` bars) above 50.
 * A tie (the close on its average, %K at 50) votes down. All four agreeing
 * marks a strong trend; the swings between show it waning.
 */
export class BinaryWaveIndicator extends RunningIndicator<Votes, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'binarywave',
    name: 'Binary Wave',
    placement: 'panel',
    defaultConfig: { ma: 20, fast: 12, slow: 26, signal: 9, roc: 12, stoch: 14 },
    inputs: { ma: { kind: 'int', min: 1 }, fast: { kind: 'int', min: 1 }, slow: { kind: 'int', min: 1 }, signal: { kind: 'int', min: 1 }, roc: { kind: 'int', min: 1 }, stoch: { kind: 'int', min: 1 } },
    shortName: 'Binary Wave',
    plots: [{ key: 'value', title: 'Wave', color: 0, kind: 'step' }],
    scale: { min: -4, max: 4 },
    levels: [0],
  };

  protected settings(config: IndicatorConfig): Settings {
    return {
      ma: getIntParam(config, 'ma', 20, 1),
      fast: getIntParam(config, 'fast', 12, 1),
      slow: getIntParam(config, 'slow', 26, 1),
      signal: getIntParam(config, 'signal', 9, 1),
      roc: getIntParam(config, 'roc', 12, 1),
      stoch: getIntParam(config, 'stoch', 14, 1),
    };
  }

  protected begin(): Votes {
    return { sum: 0, fast: smoothing(), slow: smoothing(), signal: smoothing() };
  }

  protected step(state: Votes, data: DataSeries, i: number, settings: Settings): IndicatorValue | null {
    const close = data[i].close;
    state.sum += close;
    if (i >= settings.ma) state.sum -= data[i - settings.ma].close;
    const ma = i >= settings.ma - 1 ? state.sum / settings.ma : undefined;
    const fast = emaNext(state.fast, close, settings.fast);
    const slow = emaNext(state.slow, close, settings.slow);
    const macd = fast !== undefined && slow !== undefined ? fast - slow : undefined;
    const signal = emaNext(state.signal, macd, settings.signal);
    const hi = highAt(data, i, settings.stoch);
    const lo = lowAt(data, i, settings.stoch);
    if (ma === undefined || macd === undefined || signal === undefined || i < settings.roc || hi === undefined || lo === undefined) return null;
    const k = hi > lo ? ((close - lo) / (hi - lo)) * 100 : 50;
    return { value: vote(close > ma) + vote(macd > signal) + vote(close > data[i - settings.roc].close) + vote(k > 50) };
  }
}

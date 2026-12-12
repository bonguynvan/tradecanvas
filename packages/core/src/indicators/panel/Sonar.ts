import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { emaNext, keepRecent, recent, smoothing, type Num, type Recent, type Smoothing } from '../math.js';

/** The average, its values at the last `lookback` bars, and the signal's average. */
interface Lines {
  ema: Smoothing;
  past: Recent<Num>;
  signal: Smoothing;
}

interface Settings {
  period: number;
  lookback: number;
  signal: number;
}

/**
 * Sonar: how far an EMA of the close has moved over `lookback` bars,
 * EMA(close, period) now − the same EMA `lookback` bars ago, with an EMA of
 * that as its signal. Above zero the trend is up; the signal crossing gives
 * the turns.
 */
export class SonarIndicator extends RunningIndicator<Lines, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'sonar',
    name: 'Sonar',
    placement: 'panel',
    defaultConfig: { period: 20, lookback: 9, signal: 9 },
    inputs: { period: { kind: 'int', min: 1 }, lookback: { kind: 'int', min: 1 }, signal: { kind: 'int', min: 1 } },
    shortName: 'Sonar',
    plots: [
      { key: 'sonar', title: 'Sonar', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
    levels: [0],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { period: getIntParam(config, 'period', 20, 1), lookback: getIntParam(config, 'lookback', 9, 1), signal: getIntParam(config, 'signal', 9, 1) };
  }

  protected begin(): Lines {
    return { ema: smoothing(), past: recent(), signal: smoothing() };
  }

  protected step(state: Lines, data: DataSeries, i: number, { period, lookback, signal }: Settings): IndicatorValue | null {
    const v = emaNext(state.ema, data[i].close, period);
    const before = keepRecent(state.past, v, lookback);
    const sonar = v !== undefined && before !== undefined ? v - before : undefined;
    const line = emaNext(state.signal, sonar, signal);
    if (sonar === undefined) return null;
    return line !== undefined ? { sonar, signal: line } : { sonar };
  }
}

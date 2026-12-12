import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { emaNext, smoothing, type Smoothing } from '../math.js';

/** The change and its size, each averaged twice, and the signal's average. */
interface Averages {
  change: Smoothing;
  changeTwice: Smoothing;
  size: Smoothing;
  sizeTwice: Smoothing;
  signal: Smoothing;
}

interface Settings {
  short: number;
  long: number;
  signal: number;
}

/**
 * SMI Ergodic (Blau): the bar-to-bar change of the close, smoothed twice by
 * EMAs (`long`, then `short`), over its absolute value smoothed the same way:
 * between −1 and 1. A `signal` EMA of it, and their gap as the oscillator.
 */
export class SMIErgodicIndicator extends RunningIndicator<Averages, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'smiergodic',
    name: 'SMI Ergodic',
    placement: 'panel',
    defaultConfig: { short: 5, long: 20, signal: 5, source: 'close' },
    shortName: 'SMIIO',
    inputs: { short: { kind: 'int', min: 1 }, long: { kind: 'int', min: 1 }, signal: { kind: 'int', min: 1 }, source: { source: true } },
    plots: [
      { key: 'oscillator', title: 'Oscillator', color: 2, kind: 'histogram', tone: 'sign', downColor: 3 },
      { key: 'indicator', title: 'Indicator', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
    scale: { zero: true },
  };

  protected settings(config: IndicatorConfig): Settings {
    return { short: getIntParam(config, 'short', 5, 1), long: getIntParam(config, 'long', 20, 1), signal: getIntParam(config, 'signal', 5, 1) };
  }

  protected begin(): Averages {
    return { change: smoothing(), changeTwice: smoothing(), size: smoothing(), sizeTwice: smoothing(), signal: smoothing() };
  }

  protected step(state: Averages, data: DataSeries, i: number, { short, long, signal }: Settings): IndicatorValue | null {
    const change = i === 0 ? undefined : data[i].close - data[i - 1].close;
    const num = emaNext(state.changeTwice, emaNext(state.change, change, long), short);
    const den = emaNext(state.sizeTwice, emaNext(state.size, change === undefined ? undefined : Math.abs(change), long), short);
    const indicator = num === undefined || !den ? undefined : num / den;
    const line = emaNext(state.signal, indicator, signal);
    if (indicator === undefined) return null;
    return line === undefined ? { indicator } : { indicator, signal: line, oscillator: indicator - line };
  }
}

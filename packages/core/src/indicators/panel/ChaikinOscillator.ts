import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';

/** The accumulation line so far, and its two averages. */
interface Line {
  adl: number;
  fast: number;
  slow: number;
}

interface Lengths {
  fast: number;
  slow: number;
}

/**
 * Chaikin Oscillator = EMA(ADL, fast) - EMA(ADL, slow)
 * where ADL = cumulative Σ Money Flow Volume,
 * and Money Flow Volume = ((close - low) - (high - close)) / (high - low) * volume.
 */
export class ChaikinOscillatorIndicator extends RunningIndicator<Line, Lengths> {
  descriptor: IndicatorDescriptor = {
    id: 'chaikinOsc',
    name: 'Chaikin Oscillator',
    placement: 'panel' as const,
    defaultConfig: { fast: 3, slow: 10 },
    inputs: { fast: { kind: 'int', min: 1 }, slow: { kind: 'int', min: 1 } },
    shortName: 'Chaikin Osc',
    plots: [{ key: 'value', title: 'Chaikin', color: 0, kind: 'histogram', tone: 'sign', downColor: 1 }],
  };

  protected settings(config: IndicatorConfig): Lengths {
    return { fast: getIntParam(config, 'fast', 3, 1), slow: getIntParam(config, 'slow', 10, 1) };
  }

  protected begin(): Line {
    return { adl: 0, fast: 0, slow: 0 };
  }

  protected step(state: Line, data: DataSeries, i: number, { fast, slow }: Lengths): IndicatorValue | null {
    const { high, low, close, volume } = data[i];
    const range = high - low;
    const mfm = range === 0 ? 0 : ((close - low) - (high - close)) / range;
    state.adl += mfm * volume;

    if (i === 0) {
      state.fast = state.adl;
      state.slow = state.adl;
    } else {
      state.fast = (state.adl - state.fast) * (2 / (fast + 1)) + state.fast;
      state.slow = (state.adl - state.slow) * (2 / (slow + 1)) + state.slow;
    }
    return i >= slow - 1 ? { value: state.fast - state.slow, adl: state.adl } : null;
  }
}

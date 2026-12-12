import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { emaNext, smoothing, type Smoothing } from '../math.js';

const START = 1000;

/**
 * An index from 1000 that takes the close's percent change only on the bars
 * whose volume moved the way `counts` says, with an EMA of it as a signal.
 */
abstract class VolumeIndex extends RunningIndicator<Index, number> {
  protected abstract counts(volume: number, previous: number): boolean;

  protected settings(config: IndicatorConfig): number {
    return getIntParam(config, 'signal', 255, 1);
  }

  protected begin(): Index {
    return { value: START, signal: smoothing() };
  }

  protected step(state: Index, data: DataSeries, i: number, length: number): IndicatorValue {
    if (i > 0) {
      const prev = data[i - 1].close;
      if (prev !== 0 && this.counts(data[i].volume, data[i - 1].volume)) state.value *= data[i].close / prev;
    }
    const signal = emaNext(state.signal, state.value, length);
    return signal !== undefined ? { value: state.value, signal } : { value: state.value };
  }
}

/** The index so far, and its signal's average. */
interface Index {
  value: number;
  signal: Smoothing;
}

/**
 * Negative Volume Index: follows the close only on bars when volume fell,
 * where the informed money is said to trade. Above its signal (an EMA,
 * 255 bars by default) leans bullish.
 */
export class NegativeVolumeIndexIndicator extends VolumeIndex {
  descriptor: IndicatorDescriptor = {
    id: 'nvi',
    name: 'Negative Volume Index',
    placement: 'panel',
    defaultConfig: { signal: 255 },
    inputs: { signal: { kind: 'int', min: 1 } },
    shortName: 'NVI',
    plots: [
      { key: 'value', title: 'NVI', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
  };

  protected counts(volume: number, previous: number): boolean {
    return volume < previous;
  }
}

/** Positive Volume Index: follows the close only on bars when volume rose, the crowd's days. */
export class PositiveVolumeIndexIndicator extends VolumeIndex {
  descriptor: IndicatorDescriptor = {
    id: 'pvi',
    name: 'Positive Volume Index',
    placement: 'panel',
    defaultConfig: { signal: 255 },
    inputs: { signal: { kind: 'int', min: 1 } },
    shortName: 'PVI',
    plots: [
      { key: 'value', title: 'PVI', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
  };

  protected counts(volume: number, previous: number): boolean {
    return volume > previous;
  }
}

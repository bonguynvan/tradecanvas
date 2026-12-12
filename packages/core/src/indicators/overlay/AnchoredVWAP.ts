import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { barTimeUnit, normalizeBarTime } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getNumberParam } from '../params.js';

/** Whether the anchor is behind, and the volume and the volume at its price summed since. */
interface Sums {
  anchored: boolean;
  volume: number;
  volumePrice: number;
}

/** Where the sums start, in milliseconds, and what a bar's time is multiplied by to be read in them; no time: from the first bar. */
interface Anchor {
  ms: number;
  unit: number;
}

/**
 * Anchored VWAP — a VWAP from the bar at `params.anchorTime` on: a time in
 * milliseconds (one in seconds is read too), whichever unit the bars are
 * timed in. With no anchor, or one before the first bar, it runs over every
 * bar loaded (VWAP's `anchor: 'all'`).
 */
export class AnchoredVWAPIndicator extends RunningIndicator<Sums, Anchor> {
  descriptor: IndicatorDescriptor = {
    id: 'avwap',
    name: 'Anchored VWAP',
    placement: 'overlay' as const,
    defaultConfig: { anchorTime: 0 },
    inputs: { anchorTime: { kind: 'int' } },
    shortName: 'AVWAP',
    plots: [{ key: 'value', title: 'AVWAP', color: 0 }],
  };

  protected settings(config: IndicatorConfig, data: DataSeries): Anchor {
    const anchorTime = getNumberParam(config, 'anchorTime', 0);
    // Both read in milliseconds: bars timed in seconds never reached an anchor in ms.
    return anchorTime > 0 ? { ms: normalizeBarTime(anchorTime), unit: barTimeUnit(data) } : { ms: Number.NEGATIVE_INFINITY, unit: 1 };
  }

  protected begin(): Sums {
    return { anchored: false, volume: 0, volumePrice: 0 };
  }

  protected step(state: Sums, data: DataSeries, i: number, anchor: Anchor): IndicatorValue | null {
    if (!state.anchored && !(data[i].time * anchor.unit >= anchor.ms)) return null;
    state.anchored = true;
    const typical = (data[i].high + data[i].low + data[i].close) / 3;
    state.volume += data[i].volume;
    state.volumePrice += typical * data[i].volume;
    return state.volume > 0 ? { value: state.volumePrice / state.volume } : null;
  }
}

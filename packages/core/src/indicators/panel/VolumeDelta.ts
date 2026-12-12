import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { barDelta } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getNumberParam } from '../params.js';
import { periodKeyer, periodsAreSettled, type PeriodKeyer } from '../periods.js';

/** Where the cumulative delta starts again: never (`'all'`, the default), or with each session, week or month. */
export const VOLUME_DELTA_ANCHORS = ['all', 'session', 'week', 'month'] as const;
type VolumeDeltaAnchor = (typeof VOLUME_DELTA_ANCHORS)[number];

/** The anchor `config` asks for; one it does not know is `'all'`. */
function readAnchor(config: IndicatorConfig): VolumeDeltaAnchor {
  const anchor = config.params.anchor;
  return (VOLUME_DELTA_ANCHORS as readonly unknown[]).includes(anchor) ? (anchor as VolumeDeltaAnchor) : 'all';
}

/** The total so far in the period it is of; no period before the first bar. */
interface Total {
  running: number;
  period: number | null;
}

interface Settings {
  cumulative: boolean;
  /** The period a bar is of, where the total starts over with each; null where it never does. */
  keyOf: PeriodKeyer | null;
}

/**
 * Volume delta: what the buyers took of each bar less what the sellers
 * did. A bar that says who took its trades (`buyVolume`) gives its true
 * delta. One that does not is read from the way it closed: all of its
 * volume up when it closed at or over its open, down otherwise, which is
 * the nearest an OHLCV bar comes. `mode: 0` shows each bar's delta as a
 * histogram; `mode: 1` the running sum (the cumulative delta), started
 * again with each `anchor` period when one is given.
 */
export class VolumeDeltaIndicator extends RunningIndicator<Total, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'voldelta',
    name: 'Volume Delta',
    placement: 'panel' as const,
    defaultConfig: { mode: 0, anchor: 'all' },
    inputs: { mode: { kind: 'int', min: 0, max: 1, label: 'Cumulative' }, anchor: { options: VOLUME_DELTA_ANCHORS } },
    shortName: 'Vol Δ',
    plots: [{ key: 'value', title: 'Delta', color: 0, kind: 'histogram', tone: { field: 'up' }, downColor: 1 }],
  };

  protected settings(config: IndicatorConfig, data: DataSeries): Settings {
    const cumulative = getNumberParam(config, 'mode', 0) >= 1;
    const anchor = readAnchor(config);
    return { cumulative, keyOf: cumulative && anchor !== 'all' ? periodKeyer(data, anchor, config.exchangeTimeZone, config.sessionStart) : null };
  }

  protected begin(): Total {
    return { running: 0, period: null };
  }

  protected step(state: Total, data: DataSeries, i: number, { cumulative, keyOf }: Settings): IndicatorValue {
    const bar = data[i];
    // The bar's own count where it has one; else the way it closed.
    const delta = barDelta(bar) ?? (bar.close >= bar.open ? bar.volume : -bar.volume);
    if (keyOf) {
      const key = keyOf(bar.time);
      if (key !== state.period) state.running = 0;
      state.period = key;
    }
    state.running += delta;
    return { value: cumulative ? state.running : delta, up: delta >= 0 ? 1 : 0 };
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    // What it was last computed from, not what it has now: the bar that fills the spacing's bars may be the one that changes it.
    return periodsAreSettled(prev.series?.length ?? 0) ? super.update(data, config, prev, from) : null;
  }
}

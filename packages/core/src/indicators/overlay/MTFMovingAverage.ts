import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue, TimeFrame } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { periodKeyer, periodsAreSettled, type PeriodKeyer } from '../periods.js';
import { keepRecent, meanOfRecent, recent, type Recent } from '../math.js';

/**
 * The frame the bar before was in and its close so far, the closes of the
 * last `period` frames that ended, and their average:
 * none before there are as many.
 */
interface Frames {
  key: number;
  close: number;
  past: Recent<number>;
  ma: number | null;
}

interface Settings {
  period: number;
  keyOf: PeriodKeyer;
}

/**
 * Higher-timeframe moving average drawn on the current chart. Base bars are
 * grouped into buckets of the configured timeframe; the MA is a simple average
 * of *completed* higher-timeframe closes, so the value is flat within each
 * bucket and steps at its boundary — non-repainting (the in-progress HTF bar
 * never contributes until it closes). Days, weeks, months and the hour
 * frames that divide a day (2h to 12h) start at midnight on the exchange's
 * clock (`config.exchangeTimeZone`), as VWAP's do: in Ho Chi Minh City a 4h
 * frame steps at 01:00, 05:00… UTC. A feed's own 4h bars stay on UTC's grid
 * (00:00, 04:00…), so in a zone whose midnight falls between UTC's 4-hour
 * marks (Ho Chi Minh City, Tokyo, New York in winter) the 4h line steps at
 * other hours than such a feed's 4h candles.
 */
export class MTFMovingAverageIndicator extends RunningIndicator<Frames, Settings> {
  descriptor: IndicatorDescriptor = {
    readsExchangeTimeZone: true,
    id: 'mtfma',
    name: 'MTF Moving Average',
    placement: 'overlay' as const,
    defaultConfig: { period: 50, timeframe: '1d', source: 'close' },
    shortName: 'MTF MA',
    inputs: { source: { source: true }, period: { kind: 'int', min: 1 } },
    plots: [{ key: 'value', title: 'MA', color: 0 }],
  };

  protected settings(config: IndicatorConfig, data: DataSeries): Settings {
    const frame = String(config.params.timeframe ?? '1d') as TimeFrame;
    return { period: getIntParam(config, 'period', 50, 1), keyOf: periodKeyer(data, frame, config.exchangeTimeZone, config.sessionStart) };
  }

  protected begin(): Frames {
    return { key: NaN, close: 0, past: recent(), ma: null };
  }

  protected step(state: Frames, data: DataSeries, i: number, { period, keyOf }: Settings): IndicatorValue | null {
    const key = keyOf(data[i].time);
    if (i > 0 && key !== state.key) {
      // The frame before just ended: its close is the last of the closes averaged.
      keepRecent(state.past, state.close, period);
      state.ma = meanOfRecent(state.past, period) ?? null;
    }
    state.key = key;
    state.close = data[i].close;
    return state.ma === null ? null : { value: state.ma };
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    // What it was last computed from, not what it has now: the bar that fills the spacing's bars may be the one that changes it.
    return periodsAreSettled(prev.series?.length ?? 0) ? super.update(data, config, prev, from) : null;
  }
}

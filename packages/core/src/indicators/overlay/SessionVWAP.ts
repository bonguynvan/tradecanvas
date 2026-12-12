import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { barsAreDaily } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { periodKeyer, periodsAreSettled, type PeriodKeyer } from '../periods.js';

/** The session the sums are of, and its volume at its price, at its price squared, and its volume; no session before the first bar. */
interface Session {
  key: number | null;
  pv: number;
  pv2: number;
  v: number;
}

interface Settings {
  bands: number;
  keyOf: PeriodKeyer;
}

const MOST_BANDS = 3;

/**
 * Session VWAP — the session VWAP (`vwap`'s default anchor) with its bands:
 * a volume-weighted average of the typical price (H+L+C)/3 that starts again
 * each trading day, from midnight on the exchange's clock
 * (`config.exchangeTimeZone`, else UTC), the way intraday traders read it.
 * `avwap` starts at a bar you choose instead.
 *
 * `bands` (0–3) adds volume-weighted standard-deviation bands at ±1σ…±3σ around
 * the session VWAP — the classic VWAP band envelope. On daily bars each
 * session is one bar, whose bands sit on its line: it gives the line alone.
 */
export class SessionVWAPIndicator extends RunningIndicator<Session, Settings> {
  descriptor: IndicatorDescriptor = {
    readsExchangeTimeZone: true,
    id: 'svwap',
    name: 'Session VWAP',
    placement: 'overlay' as const,
    defaultConfig: { bands: 1 },
    inputs: { bands: { kind: 'int', min: 0, max: 3 } },
    shortName: 'SVWAP',
    plots: [
      { key: 'value', title: 'VWAP', color: 0, breakOn: 'session' },
      { key: 'u1', title: '+1σ', color: 1, width: 1, lineStyle: 'dashed', opacity: 0.55, breakOn: 'session' },
      { key: 'l1', title: '−1σ', color: 1, width: 1, lineStyle: 'dashed', opacity: 0.55, breakOn: 'session' },
      { key: 'u2', title: '+2σ', color: 1, width: 1, lineStyle: 'dashed', opacity: 0.55, breakOn: 'session' },
      { key: 'l2', title: '−2σ', color: 1, width: 1, lineStyle: 'dashed', opacity: 0.55, breakOn: 'session' },
      { key: 'u3', title: '+3σ', color: 1, width: 1, lineStyle: 'dashed', opacity: 0.55, breakOn: 'session' },
      { key: 'l3', title: '−3σ', color: 1, width: 1, lineStyle: 'dashed', opacity: 0.55, breakOn: 'session' },
    ],
  };

  protected settings(config: IndicatorConfig, data: DataSeries): Settings {
    return {
      // A day of one bar has no spread: its bands would be its line, neither drawn nor read.
      bands: barsAreDaily(data) === true ? 0 : Math.min(MOST_BANDS, getIntParam(config, 'bands', 1, 0)),
      keyOf: periodKeyer(data, 'session', config.exchangeTimeZone, config.sessionStart),
    };
  }

  protected begin(): Session {
    return { key: null, pv: 0, pv2: 0, v: 0 };
  }

  protected step(state: Session, data: DataSeries, i: number, { bands, keyOf }: Settings): IndicatorValue | null {
    const bar = data[i];
    const key = keyOf(bar.time);
    if (key !== state.key) {
      state.pv = 0;
      state.pv2 = 0;
      state.v = 0;
      state.key = key;
    }
    const typical = (bar.high + bar.low + bar.close) / 3;
    state.pv += typical * bar.volume;
    state.pv2 += typical * typical * bar.volume;
    state.v += bar.volume;
    if (!(state.v > 0)) return null;
    const vwap = state.pv / state.v;
    if (bands === 0) return { value: vwap, session: key };
    const sd = Math.sqrt(Math.max(0, state.pv2 / state.v - vwap * vwap));
    // A point written whole for each count of bands: one filled key by key took longer than the bar's sums.
    if (bands === 1) return { value: vwap, session: key, u1: vwap + sd, l1: vwap - sd };
    if (bands === 2) return { value: vwap, session: key, u1: vwap + sd, l1: vwap - sd, u2: vwap + 2 * sd, l2: vwap - 2 * sd };
    return { value: vwap, session: key, u1: vwap + sd, l1: vwap - sd, u2: vwap + 2 * sd, l2: vwap - 2 * sd, u3: vwap + 3 * sd, l3: vwap - 3 * sd };
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    // What it was last computed from, not what it has now: the bar that fills the spacing's bars may be the one that changes it.
    return periodsAreSettled(prev.series?.length ?? 0) ? super.update(data, config, prev, from) : null;
  }
}

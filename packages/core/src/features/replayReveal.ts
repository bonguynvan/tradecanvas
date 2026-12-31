import type { SignalMarker, TradeZone } from '@tradecanvas/commons';
import { timeInSeriesUnit } from '@tradecanvas/commons';

type Bars = ArrayLike<{ time: number }>;
const NO_BARS: Bars = [];

/**
 * The markers a replay has reached: those before `until` (everything shown
 * so far is before it), from `from` on (a replay without the history before
 * its start). `null`, without a replay: all of them. The limits are in the
 * unit of `bars`, which a marker's own time is read in.
 */
export function revealMarkers(markers: readonly SignalMarker[], until: number | null, from = -Infinity, bars = NO_BARS): readonly SignalMarker[] {
  if (until === null) return markers;
  return markers.filter((m) => {
    const time = timeInSeriesUnit(m.time, bars);
    return time >= from && time < until;
  });
}

/**
 * The trades a replay has reached: those entered before `until` (and from
 * `from` on), each drawn open (no exit, no result) until its exit is
 * reached. `null`: all of them.
 */
export function revealZones(zones: readonly TradeZone[], until: number | null, from = -Infinity, bars = NO_BARS): readonly TradeZone[] {
  if (until === null) return zones;
  return zones
    .filter((z) => {
      const entered = timeInSeriesUnit(z.entryTime, bars);
      return entered >= from && entered < until;
    })
    .map((z) => {
      if (z.exitTime === undefined || timeInSeriesUnit(z.exitTime, bars) < until) return z;
      const { exitTime: _exitTime, exitPrice: _exitPrice, pnl: _pnl, pnlPercent: _pnlPercent, ...open } = z;
      return open;
    });
}

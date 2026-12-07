import { Ring } from '../Ring.js';
import { cell } from '../scope.js';
import { windowOf } from './averages.js';
import { cleanPrices, num, windowed, type BarPrices, type Step } from './common.js';

/*
 * Sums of where the price stands within its range, of volume, and of how
 * far back an extreme is. The ones a built-in indicator draws (Stochastic,
 * MFI, OBV, Parabolic SAR) take its steps, so the values are the chart's.
 */

/** The raw stochastic %K: where `value` stands between the lowest low and the highest high of the last `period` bars, 0 to 100; 50 when they are one. */
export function stoch(period: number): (value: number, high: number, low: number) => number {
  const p = windowed(period);
  const highs = new Ring(p);
  const lows = new Ring(p);
  return (value, high, low) => {
    highs.push(num(high));
    lows.push(num(low));
    const h = windowOf(highs, p);
    const l = windowOf(lows, p);
    const v = num(value);
    if (!h || !l || Number.isNaN(v)) return Number.NaN;
    const top = Math.max(...h);
    const bottom = Math.min(...l);
    return top === bottom ? 50 : ((v - bottom) / (top - bottom)) * 100;
  };
}

/**
 * The Money Flow Index of `value` (the typical price, as the built-in MFI
 * reads) and the volume: the share of the last `period` bars' money that
 * came on bars where it rose, 0 to 100; 100 when it never fell.
 */
export function mfi(period: number): (value: number, volume: number) => number {
  const p = windowed(period);
  const prices = new Ring(p + 1);
  const volumes = new Ring(p + 1);
  return (value, volume) => {
    prices.push(num(value));
    volumes.push(num(volume));
    const tp = windowOf(prices, p + 1);
    const vol = windowOf(volumes, p + 1);
    if (!tp || !vol) return Number.NaN;
    let up = 0;
    let down = 0;
    for (let j = 1; j <= p; j++) {
      if (tp[j] > tp[j - 1]) up += tp[j] * vol[j];
      else if (tp[j] < tp[j - 1]) down += tp[j] * vol[j];
    }
    return down === 0 ? 100 : 100 - 100 / (1 + up / down);
  };
}

/** On-balance volume: each bar's volume added when the close rose, taken away when it fell; 0 on the first bar. */
export function obv(): (close: number, volume: number) => number {
  const state = cell({ value: 0, prev: Number.NaN });
  return (close, volume) => {
    const c = num(close);
    // A missing close gives none, and the next close is compared with the last one: the built-in reads a missing close as the one before.
    if (Number.isNaN(c)) return Number.NaN;
    const prev = state.prev;
    state.prev = c;
    if (Number.isNaN(prev)) return state.value;
    const vol = Number.isFinite(volume) ? volume : 0;
    if (c > prev) state.value += vol;
    else if (c < prev) state.value -= vol;
    return state.value;
  };
}

/**
 * Parabolic SAR, as the built-in: from the second bar, its trend first read
 * from the first two closes. The step starts at `start`, grows by
 * `increment` with each new extreme, up to `max`, and starts again at a turn.
 */
export function sar(start = 0.02, increment = 0.02, max = 0.2): (bar: BarPrices) => number {
  const clean = cleanPrices();
  const s = cell({ bars: 0, up: 0, af: 0, ep: 0, sar: 0, high1: 0, low1: 0, high2: 0, low2: 0, close1: 0 });
  return (raw) => {
    const bar = clean(raw);
    if (Number.isNaN(bar.close)) return Number.NaN;
    s.bars++;
    if (s.bars === 1) {
      s.high1 = bar.high;
      s.low1 = bar.low;
      s.close1 = bar.close;
      return Number.NaN;
    }
    if (s.bars === 2) {
      s.up = bar.close > s.close1 ? 1 : 0;
      s.af = start;
      s.ep = s.up ? s.high1 : s.low1;
      s.sar = s.up ? s.low1 : s.high1;
    }
    s.sar += s.af * (s.ep - s.sar);
    if (s.up) {
      s.sar = Math.min(s.sar, s.low1);
      if (s.bars > 2) s.sar = Math.min(s.sar, s.low2);
      if (bar.low < s.sar) {
        s.up = 0;
        s.sar = s.ep;
        s.ep = bar.low;
        s.af = start;
      } else if (bar.high > s.ep) {
        s.ep = bar.high;
        s.af = Math.min(s.af + increment, max);
      }
    } else {
      s.sar = Math.max(s.sar, s.high1);
      if (s.bars > 2) s.sar = Math.max(s.sar, s.high2);
      if (bar.high > s.sar) {
        s.up = 1;
        s.sar = s.ep;
        s.ep = bar.high;
        s.af = start;
      } else if (bar.low < s.ep) {
        s.ep = bar.low;
        s.af = Math.min(s.af + increment, max);
      }
    }
    s.high2 = s.high1;
    s.low2 = s.low1;
    s.high1 = bar.high;
    s.low1 = bar.low;
    return s.sar;
  };
}

/** How many bars back the extreme of the last `period` values is, as an offset at or under 0; the newest of equal ones. */
function extremeBars(period: number, beats: (a: number, b: number) => boolean): Step {
  const p = windowed(period);
  const ring = new Ring(p);
  return (value) => {
    ring.push(num(value));
    const values = windowOf(ring, p);
    if (!values) return Number.NaN;
    let best = p - 1;
    for (let j = p - 2; j >= 0; j--) if (beats(values[j], values[best])) best = j;
    return best - (p - 1);
  };
}

/** How many bars back the highest of the last `period` values is, as an offset at or under 0. */
export function highestbars(period: number): Step {
  return extremeBars(period, (a, b) => a > b);
}

/** How many bars back the lowest of the last `period` values is, as an offset at or under 0. */
export function lowestbars(period: number): Step {
  return extremeBars(period, (a, b) => a < b);
}

/** Whether a value is beyond every one of the `period` before it. */
function beyond(period: number, beats: (a: number, b: number) => boolean): (value: number) => boolean {
  const p = windowed(period);
  const ring = new Ring(p + 1);
  return (value) => {
    ring.push(num(value));
    const values = windowOf(ring, p + 1);
    if (!values) return false;
    for (let k = 0; k < p; k++) if (!beats(values[p], values[k])) return false;
    return true;
  };
}

/** Whether the value is over every one of the `period` before it. */
export function rising(period: number): (value: number) => boolean {
  return beyond(period, (a, b) => a > b);
}

/** Whether the value is under every one of the `period` before it. */
export function falling(period: number): (value: number) => boolean {
  return beyond(period, (a, b) => a < b);
}

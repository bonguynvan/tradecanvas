import { Ring } from '../Ring.js';
import { cell } from '../scope.js';
import { windowOf } from './averages.js';
import { num, whole, windowed, type Step } from './common.js';

/*
 * Sums over a window of the last `period` values. As the simple average, a
 * window with a missing value (NaN) in it gives none: each needs `period`
 * numbers in a row. The ones a built-in indicator draws (ALMA, LSMA) take
 * its steps, so the values are the chart's.
 */

/** A sum over each whole window of `p` values. */
function overWindow(period: number, of: (values: number[], p: number) => number): Step {
  const p = windowed(period);
  const ring = new Ring(p);
  return (value) => {
    ring.push(num(value));
    const values = windowOf(ring, p);
    return values ? of(values, p) : Number.NaN;
  };
}

/** The longest window of the sums the built-in indicators cap (ALMA, LSMA). */
const MAX_WINDOW = 5000;

const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
const ascending = (values: number[]) => [...values].sort((a, b) => a - b);

/** The sum of the last `period` values. */
export function sum(period: number): Step {
  return overWindow(period, total);
}

/** The running total of every value so far; a missing one is passed over. None before the first number. */
export function cum(): Step {
  const state = cell({ total: 0, seen: 0 });
  return (value) => {
    const v = num(value);
    if (!Number.isNaN(v)) {
      state.total += v;
      state.seen = 1;
    }
    return state.seen ? state.total : Number.NaN;
  };
}

/** The middle of the last `period` values; of an even count, the mean of the two in the middle. */
export function median(period: number): Step {
  return overWindow(period, (values, p) => {
    const s = ascending(values);
    const mid = Math.floor(p / 2);
    return p % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  });
}

/** A percentage within 0 and 100, or NaN for one that is no number. */
function percent(percentage: number): number {
  return Number.isFinite(percentage) ? Math.min(100, Math.max(0, percentage)) : Number.NaN;
}

/** The value `percentage` of the way up the last `period` values, by the nearest rank: one of the values itself. */
export function percentileNearestRank(period: number, percentage: number): Step {
  const pct = percent(percentage);
  return overWindow(period, (values, p) => {
    if (Number.isNaN(pct)) return Number.NaN;
    // The rank as a whole number before dividing: 7 % of 100 is rank 7, where 0.07 * 100 is a hair over 7.
    const rank = Math.max(1, Math.ceil(Math.round(pct * p * 1e6) / 1e8));
    return ascending(values)[rank - 1];
  });
}

/** The value `percentage` of the way up the last `period` values, between the two values either side of it. */
export function percentileLinearInterpolation(period: number, percentage: number): Step {
  const pct = percent(percentage);
  return overWindow(period, (values, p) => {
    if (Number.isNaN(pct)) return Number.NaN;
    const s = ascending(values);
    const x = (pct * (p - 1)) / 100;
    const below = Math.floor(x);
    return s[below] + (s[Math.ceil(x)] - s[below]) * (x - below);
  });
}

/** How many of the `period` values before this one are at or under it, as a percentage. */
export function percentrank(period: number): Step {
  const p = windowed(period);
  const ring = new Ring(p + 1);
  return (value) => {
    ring.push(num(value));
    const values = windowOf(ring, p + 1);
    if (!values) return Number.NaN;
    const now = values[p];
    let under = 0;
    for (let k = 0; k < p; k++) if (values[k] <= now) under++;
    return (under / p) * 100;
  };
}

/** The mean distance of the last `period` values from their mean. */
export function dev(period: number): Step {
  return overWindow(period, (values, p) => {
    const mean = total(values) / p;
    return total(values.map((v) => Math.abs(v - mean))) / p;
  });
}

/** The variance of the whole population of the last `period` values: `ta.stdev` squared, worked out the same way. */
export function variance(period: number): Step {
  return overWindow(period, (values, p) => {
    let sum = 0;
    let sumSq = 0;
    for (const v of values) {
      sum += v;
      sumSq += v * v;
    }
    const mean = sum / p;
    return Math.max(0, sumSq / p - mean * mean);
  });
}

/** How closely two values move together over the last `period` bars, from -1 to 1; none while either stays flat. */
export function correlation(period: number): (a: number, b: number) => number {
  const p = windowed(period);
  const as = new Ring(p);
  const bs = new Ring(p);
  return (a, b) => {
    as.push(num(a));
    bs.push(num(b));
    const x = windowOf(as, p);
    const y = windowOf(bs, p);
    if (!x || !y) return Number.NaN;
    const mx = total(x) / p;
    const my = total(y) / p;
    let xy = 0;
    let xx = 0;
    let yy = 0;
    for (let k = 0; k < p; k++) {
      xy += (x[k] - mx) * (y[k] - my);
      xx += (x[k] - mx) ** 2;
      yy += (y[k] - my) ** 2;
    }
    return xx > 0 && yy > 0 ? xy / Math.sqrt(xx * yy) : Number.NaN;
  };
}

/** The least-squares line through the last `period` values (2 to 5000), read at the newest (or `offset` bars before it), as the built-in LSMA. */
export function linreg(period: number, offset = 0): Step {
  const back = Math.max(-1000, Math.round(Number.isFinite(offset) ? offset : 0));
  return overWindow(Math.max(2, whole(Math.min(MAX_WINDOW, period))), (values, p) => {
    const sx = (p * (p - 1)) / 2;
    const sxx = ((p - 1) * p * (2 * p - 1)) / 6;
    const denom = p * sxx - sx * sx;
    let sy = 0;
    let sxy = 0;
    for (let x = 0; x < p; x++) {
      sy += values[x];
      sxy += x * values[x];
    }
    const slope = (p * sxy - sx * sy) / denom;
    return (sy - slope * sx) / p + slope * (p - 1 - back);
  });
}

/** The Arnaud Legoux moving average, as the built-in ALMA: weights in a bell `offset` of the way along the window, `sigma` setting its width. */
export function alma(period: number, offset = 0.85, sigma = 6): Step {
  const p = whole(Math.min(MAX_WINDOW, period));
  // A setting that is no number is the default, as the built-in reads it.
  const m = Math.min(1, Math.max(0, Number.isFinite(offset) ? offset : 0.85)) * (p - 1);
  const s = p / Math.max(0.5, Number.isFinite(sigma) ? sigma : 6);
  // Weight j applies to the j-th oldest value of the window.
  const weights = Array.from({ length: p }, (_, j) => Math.exp(-((j - m) ** 2) / (2 * s * s)));
  const norm = total(weights);
  return overWindow(p, (values) => {
    let sum = 0;
    for (let j = 0; j < p; j++) sum += weights[j] * values[j];
    return sum / norm;
  });
}

/** The symmetrically weighted average of the last four values: weights 1, 2, 2, 1. */
export function swma(): Step {
  return overWindow(4, (v) => (v[0] + 2 * v[1] + 2 * v[2] + v[3]) / 6);
}

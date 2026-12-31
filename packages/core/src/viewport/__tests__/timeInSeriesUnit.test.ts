import { describe, it, expect } from 'vitest';
import { timeInSeriesUnit } from '@tradecanvas/commons';

const DAY = 86_400;
const series = (from: string, to: string, unit: 1 | 1000) => [from, to].map((d) => ({ time: (Date.parse(d) / 1000) * unit }));
const seconds = (d: string) => Date.parse(d) / 1000;

describe('timeInSeriesUnit', () => {
  const s = series('2025-01-01', '2026-01-01', 1);
  const ms = series('2025-01-01', '2026-01-01', 1000);

  it('gives a time in the unit of the series, whichever it came in', () => {
    for (const day of ['2025-06-01', '2025-01-01', '2026-01-01', '2027-03-01', '1999-01-01']) {
      const t = seconds(day);
      expect(timeInSeriesUnit(t, s)).toBe(t);
      expect(timeInSeriesUnit(t * 1000, s)).toBe(t);
      expect(timeInSeriesUnit(t, ms)).toBe(t * 1000);
      expect(timeInSeriesUnit(t * 1000, ms)).toBe(t * 1000);
    }
  });

  it('keeps a millisecond time of the early seventies on a series that old', () => {
    const old = series('1960-01-04', '2026-01-01', 1000);
    for (const day of ['1970-02-02', '1971-06-01', '1972-12-29']) expect(timeInSeriesUnit(Date.parse(day), old)).toBe(Date.parse(day));
    // Before the first bar, but nearer to it read as it is.
    const later = series('1975-01-02', '2026-01-01', 1000);
    expect(timeInSeriesUnit(Date.parse('1971-06-01'), later)).toBe(Date.parse('1971-06-01'));
  });

  it('leaves a bar index, a series counted from zero, no series and no number alone', () => {
    expect(timeInSeriesUnit(40, ms)).toBe(40);
    const counted = [{ time: 0 }, { time: 100 * DAY }];
    expect(timeInSeriesUnit(150 * DAY, counted)).toBe(150 * DAY);
    expect(timeInSeriesUnit(1767225600, [])).toBe(1767225600);
    expect(timeInSeriesUnit(NaN, ms)).toBeNaN();
    expect(timeInSeriesUnit(Infinity, s)).toBe(Infinity);
  });
});

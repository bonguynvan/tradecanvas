import { describe, it, expect } from 'vitest';
import { mergeBar, type OHLCBar } from '@tradecanvas/commons';
import { DataManager, isValidBar } from '../DataManager.js';

const bar = (time: number, o: number, h: number, l: number, c: number, volume?: number): OHLCBar =>
  ({ time, open: o, high: h, low: l, close: c, ...(volume !== undefined ? { volume } : {}) });

describe('DataManager.setData', () => {
  it('keeps already well-formed bars without copying them', () => {
    const input = [bar(1, 10, 12, 9, 11, 5), bar(2, 11, 13, 10, 12, 0)];
    const dm = new DataManager();
    dm.setData(input);
    const out = dm.getData();
    expect(out).not.toBe(input); // owns its array
    expect(out[0]).toBe(input[0]);
    expect(out[1]).toBe(input[1]);
  });

  it('puts bars given out of order in time order, one per time: the last given of a time', () => {
    const dm = new DataManager();
    const late = bar(2, 20, 21, 19, 20.5, 1);
    dm.setData([bar(3, 30, 31, 29, 30, 1), bar(1, 10, 11, 9, 10, 1), bar(2, 11, 12, 10, 11, 1), late]);
    expect(dm.getData().map((b) => b.time)).toEqual([1, 2, 3]);
    expect(dm.getData()[1]).toBe(late);
  });

  it('copies and repairs bars whose high/low do not envelope open/close', () => {
    const input = [bar(1, 10, 10.5, 9, 11, 5), bar(2, 11, 13, 11.5, 11.2, 1)];
    const dm = new DataManager();
    dm.setData(input);
    const [a, b] = dm.getData();
    expect(a).not.toBe(input[0]);
    expect(a).toMatchObject({ high: 11, low: 9 });
    expect(b).toMatchObject({ high: 13, low: 11 });
    expect(input[0].high).toBe(10.5); // caller's bar untouched
  });

  it('fills a missing volume with 0', () => {
    const dm = new DataManager();
    dm.setData([bar(1, 10, 12, 9, 11)]);
    expect(dm.getData()[0].volume).toBe(0);
  });

  it('drops invalid bars', () => {
    const dm = new DataManager();
    dm.setData([
      bar(1, 10, 12, 9, 11, 1),
      bar(2, NaN, 12, 9, 11, 1),
      bar(3, 10, 8, 9, 11, 1), // high < low
      bar(4, 10, 12, 9, 11, -1),
      bar(NaN, 10, 12, 9, 11, 1),
      bar(5, 10, 12, 9, 11, 1),
    ]);
    expect(dm.getData().map((b) => b.time)).toEqual([1, 5]);
  });

  it('keeps the forming bar at its own time when a later trade goes into it', () => {
    const dm = new DataManager();
    dm.setData([bar(60, 10, 12, 9, 11, 5)]);
    dm.updateLastBarFromTick({ price: 13, volume: 2, time: 75 });
    expect(dm.getData()).toEqual([bar(60, 10, 13, 9, 13, 7)]);
  });

  it('merges a trade into a bar as mergeBar, the bar keeping its time', () => {
    expect(mergeBar(bar(60, 10, 12, 9, 11, 5), { price: 8, volume: 1, time: 90 })).toEqual(bar(60, 10, 12, 8, 8, 6));
  });

  it('never mutates shared bars on later updates', () => {
    const input = [bar(1, 10, 12, 9, 11, 5), bar(2, 11, 13, 10, 12, 5)];
    const dm = new DataManager();
    dm.setData(input);
    dm.updateLastBarFromTick({ price: 20, volume: 1, time: 2 });
    dm.updateLastBar(bar(2, 11, 14, 10, 13, 6));
    expect(input[1]).toEqual(bar(2, 11, 13, 10, 12, 5));
    expect(dm.getData()[1].close).toBe(13);
  });
});

describe('DataManager.prependBars', () => {
  it('adds the bars older than the first one, in time order, and counts them', () => {
    const dm = new DataManager();
    dm.setData([bar(10, 1, 1, 1, 1, 1), bar(11, 1, 1, 1, 1, 1)]);
    const added = dm.prependBars([bar(8, 2, 2, 2, 2, 1), bar(7, 3, 3, 3, 3, 1), bar(9, 4, 4, 4, 4, 1)]);
    expect(added).toBe(3);
    expect(dm.getData().map((b) => b.time)).toEqual([7, 8, 9, 10, 11]);
  });

  it('skips bars at or after the first loaded bar, duplicates and invalid bars', () => {
    const dm = new DataManager();
    dm.setData([bar(10, 1, 1, 1, 1, 1), bar(11, 1, 1, 1, 1, 1)]);
    const added = dm.prependBars([
      bar(9, 1, 1, 1, 1, 1),
      bar(9, 5, 5, 5, 5, 1),
      bar(10, 9, 9, 9, 9, 1),
      bar(12, 1, 1, 1, 1, 1),
      bar(8, NaN, 1, 1, 1, 1),
    ]);
    expect(added).toBe(1);
    expect(dm.getData().map((b) => b.time)).toEqual([9, 10, 11]);
    expect(dm.getData()[1].open).toBe(1); // the loaded bar wins over the page's copy
  });

  it('repairs bars like setData does', () => {
    const dm = new DataManager();
    dm.setData([bar(10, 1, 1, 1, 1, 1)]);
    dm.prependBars([bar(9, 10, 10.5, 9, 11)]);
    expect(dm.getData()[0]).toMatchObject({ high: 11, low: 9, volume: 0 });
  });

  it('returns 0 and leaves the data alone when nothing is older', () => {
    const dm = new DataManager();
    dm.setData([bar(10, 1, 1, 1, 1, 1)]);
    const before = dm.getData();
    expect(dm.prependBars([bar(10, 1, 1, 1, 1, 1), bar(11, 1, 1, 1, 1, 1)])).toBe(0);
    expect(dm.prependBars([])).toBe(0);
    expect(dm.getData()).toBe(before);
  });

  it('takes every valid bar into an empty series', () => {
    const dm = new DataManager();
    expect(dm.prependBars([bar(2, 1, 1, 1, 1, 1), bar(1, 1, 1, 1, 1, 1)])).toBe(2);
    expect(dm.getData().map((b) => b.time)).toEqual([1, 2]);
  });
});

describe('DataManager — one time unit per series', () => {
  const S = 1_790_000_000; // seconds
  const seconds = () => {
    const dm = new DataManager();
    dm.setData([bar(S, 1, 2, 0.5, 1.5, 1), bar(S + 60, 1, 2, 0.5, 1.5, 1)]);
    return dm;
  };

  it('stores bars that come in milliseconds in the series’ seconds', () => {
    const dm = seconds();
    dm.appendBar(bar((S + 120) * 1000, 1, 2, 0.5, 1.5, 1));
    dm.updateLastBar(bar((S + 120) * 1000, 1, 3, 0.5, 2, 1));
    dm.updateLastBarFromTick({ price: 2.5, time: (S + 120) * 1000 });
    expect(dm.getData().map((b) => b.time)).toEqual([S, S + 60, S + 120]);
  });

  it('stores older bars in the series’ unit, so a page in milliseconds lands before the first', () => {
    const dm = seconds();
    expect(dm.prependBars([bar((S - 60) * 1000, 1, 2, 0.5, 1.5, 1)])).toBe(1);
    expect(dm.getData()[0].time).toBe(S - 60);
  });

  it('stores bars in seconds in a series in milliseconds', () => {
    const dm = new DataManager();
    dm.setData([bar(S * 1000, 1, 2, 0.5, 1.5, 1)]);
    dm.appendBar(bar(S + 60, 1, 2, 0.5, 1.5, 1));
    expect(dm.getData()[1].time).toBe((S + 60) * 1000);
  });
});

describe('DataManager.replaceBar', () => {
  const series = () => [bar(1, 10, 12, 9, 11, 5), bar(2, 11, 13, 10, 12, 1), bar(3, 12, 14, 11, 13, 2), bar(4, 13, 15, 12, 14, 3)];

  it('replaces the bar at a time, repaired like setData, and gives its index', () => {
    const dm = new DataManager();
    dm.setData(series());
    // A high under its close, and no volume: clamped and 0, as setData would.
    expect(dm.replaceBar(bar(2, 11, 11.5, 10, 12))).toEqual({ index: 1, changed: true });
    expect(dm.getData()[1]).toEqual(bar(2, 11, 12, 10, 12, 0));
    expect(dm.getData().map((b) => b.time)).toEqual([1, 2, 3, 4]);
  });

  it('gives -1 and changes nothing for a time not loaded or a bar it cannot take', () => {
    const dm = new DataManager();
    dm.setData(series());
    const before = dm.getData().slice();
    for (const given of [bar(2.5, 1, 1, 1, 1), bar(0, 1, 1, 1, 1), bar(5, 1, 1, 1, 1), bar(2, 1, 1, 2, 1), bar(2, Number.NaN, 1, 1, 1), bar(2, -1, 1, 1, 1)]) {
      expect(dm.replaceBar(given)).toEqual({ index: -1, changed: false });
    }
    expect(dm.getData()).toEqual(before);
    expect(new DataManager().replaceBar(bar(1, 1, 1, 1, 1))).toEqual({ index: -1, changed: false });
  });

  it('finds a time in milliseconds on a series in seconds', () => {
    const dm = new DataManager();
    dm.setData([bar(1_700_000_000, 1, 1, 1, 1, 1), bar(1_700_000_060, 1, 1, 1, 1, 1)]);
    expect(dm.replaceBar(bar(1_700_000_000_000, 1, 3, 1, 2, 1))).toEqual({ index: 0, changed: true });
    expect(dm.getData()[0]).toEqual(bar(1_700_000_000, 1, 3, 1, 2, 1));
  });

  it('tells a bar sent again from a changed one, after the repairs', () => {
    const dm = new DataManager();
    // An FX feed sends no volume, and this one a high under its close.
    const given = [bar(1, 1.1, 1.2, 1.0, 1.15), bar(2, 1.1, 1.12, 1.0, 1.15, 3)];
    dm.setData(given);
    const stored = dm.getData().slice();
    expect(dm.replaceBar({ ...given[0] })).toEqual({ index: 0, changed: false });
    expect(dm.replaceBar({ ...given[1] })).toEqual({ index: 1, changed: false });
    // Nothing written: the bars are the objects they were.
    expect(dm.getData()[0]).toBe(stored[0]);
    expect(dm.getData()[1]).toBe(stored[1]);
  });
});

describe('DataManager.version', () => {
  it('moves on every write that changes the bars, and only then', () => {
    const dm = new DataManager();
    const moved = (write: () => void): boolean => {
      const before = dm.version();
      write();
      return dm.version() !== before;
    };
    expect(moved(() => dm.setData([bar(10, 1, 2, 1, 2)]))).toBe(true);
    expect(moved(() => dm.appendBar(bar(20, 1, 2, 1, 2)))).toBe(true);
    // In place: the array is the same one, so only the version tells.
    expect(moved(() => dm.updateLastBar(bar(20, 1, 3, 1, 3)))).toBe(true);
    expect(moved(() => dm.updateLastBarFromTick({ time: 20, price: 4 }))).toBe(true);
    expect(moved(() => dm.replaceBar(bar(10, 1, 5, 1, 5)))).toBe(true);
    expect(moved(() => dm.prependBars([bar(5, 1, 2, 1, 2)]))).toBe(true);
    expect(moved(() => dm.clear())).toBe(true);
  });

  it('stays when nothing was written', () => {
    const dm = new DataManager();
    dm.setData([bar(10, 1, 2, 1, 2), bar(20, 1, 2, 1, 2)]);
    const before = dm.version();
    dm.replaceBar(bar(10, 1, 2, 1, 2)); // the bar it has
    dm.replaceBar(bar(15, 1, 2, 1, 2)); // no bar at that time
    dm.prependBars([bar(30, 1, 2, 1, 2)]); // not older
    dm.appendBar({ ...bar(30, 1, 2, 1, 2), high: Number.NaN });
    dm.updateLastBarFromTick({ time: 20, price: -1 });
    expect(dm.version()).toBe(before);
  });
});

// A feed's JSON often gives its prices as text ("101.5"). They passed as prices, and no chart
// type drew them: a plot with no bars and no price axis over 48 bars loaded.
describe('a bar whose prices are not numbers', () => {
  const texts = (b: OHLCBar): OHLCBar => ({ ...b, open: String(b.open), high: String(b.high), low: String(b.low), close: String(b.close) }) as unknown as OHLCBar;
  const without = (b: OHLCBar): OHLCBar => ({ ...b, open: null, high: null, low: null, close: null }) as unknown as OHLCBar;

  it('is no bar: a price as text or as null is not read as a number', () => {
    expect(isValidBar(bar(1, 10, 12, 9, 11, 5))).toBe(true);
    expect(isValidBar(texts(bar(1, 10, 12, 9, 11, 5)))).toBe(false);
    expect(isValidBar(without(bar(1, 10, 12, 9, 11, 5)))).toBe(false);
    // One price as text is enough.
    expect(isValidBar({ ...bar(1, 10, 12, 9, 11, 5), close: '11' } as unknown as OHLCBar)).toBe(false);
    expect(isValidBar({ ...bar(1, 10, 12, 9, 11, 5), open: '' } as unknown as OHLCBar)).toBe(false);
  });

  it('is left out by every write, and counted by setData', () => {
    const dm = new DataManager();
    dm.setData([bar(1, 10, 12, 9, 11, 5), texts(bar(2, 11, 13, 10, 12, 5)), without(bar(3, 12, 14, 11, 13, 5))]);
    expect(dm.getData().map((b) => b.time)).toEqual([1]);
    expect(dm.leftOut()).toBe(2);
    dm.appendBar(texts(bar(4, 12, 14, 11, 13, 5)));
    dm.updateLastBar(texts(bar(1, 12, 14, 11, 13, 5)));
    expect(dm.replaceBar(texts(bar(1, 12, 14, 11, 13, 5))).index).toBe(-1);
    expect(dm.prependBars([texts(bar(0, 9, 10, 8, 9, 1))])).toBe(0);
    expect(dm.getData()).toEqual([bar(1, 10, 12, 9, 11, 5)]);
  });

  it('none left out is counted as none, and two of a time are not counted as left out', () => {
    const dm = new DataManager();
    dm.setData([bar(1, 10, 12, 9, 11, 5), bar(1, 10, 12, 9, 11.5, 5), bar(2, 11, 13, 10, 12, 5)]);
    expect(dm.getData()).toHaveLength(2);
    expect(dm.leftOut()).toBe(0);
  });
});

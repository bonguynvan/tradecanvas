import { describe, it, expect, vi } from 'vitest';
import type { OHLCBar, Theme, ViewportState } from '@tradecanvas/commons';
import { DARK_THEME, resolveChartTheme } from '@tradecanvas/commons';
import { CrosshairHandler } from '../CrosshairHandler.js';

const bars: OHLCBar[] = Array.from({ length: 50 }, (_, i) => ({
  time: Date.UTC(2026, 0, 1) + i * 300_000, open: 100, high: 101, low: 99, close: 100, volume: 1,
}));

// 10 px per bar, bar 0 centred at x = 4.
const viewport = {
  visibleRange: { from: 0, to: 49 },
  priceRange: { min: 90, max: 110 },
  barWidth: 8,
  barSpacing: 2,
  offset: 0,
  chartRect: { x: 0, y: 0, width: 500, height: 300 },
} as ViewportState;

/** Records strokes as [x0, y0, x1, y1] and filled text. */
function recorder() {
  const lines: number[][] = [];
  const texts: string[] = [];
  const textYs: number[] = [];
  const clips: number[][] = [];
  let from: number[] = [];
  let box: number[] = [];
  const ctx = {
    setLineDash() {}, beginPath() {}, stroke() {}, fill() {}, closePath() {}, fillRect() {},
    save() {}, restore() {}, quadraticCurveTo() {}, arcTo() {}, roundRect() {},
    rect(x: number, y: number, w: number, h: number) { box = [x, y, w, h]; },
    clip() { clips.push(box); },
    moveTo(x: number, y: number) { from = [x, y]; },
    lineTo(x: number, y: number) { lines.push([...from, x, y]); from = [x, y]; },
    measureText: (t: string) => ({ width: t.length * 6 }),
    fillText(t: string, _x: number, y: number) { texts.push(t); textYs.push(y); },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, lines, texts, textYs, clips };
}

const theme = DARK_THEME as Theme;

describe('CrosshairHandler mirrored crosshair', () => {
  it('draws only a vertical line on the mirrored bar, and fires no callback', async () => {
    const handler = new CrosshairHandler();
    const callback = vi.fn();
    handler.setCallback(callback);
    handler.setData(bars);
    handler.setSyncedSlot(12);

    const { ctx, lines } = recorder();
    handler.render(ctx, viewport, theme);
    await Promise.resolve();

    expect(lines).toEqual([[124.5, 0, 124.5, 300]]);
    expect(callback).not.toHaveBeenCalled();
  });

  it('labels the mirrored bar on the time axis but not the price axis', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.setSyncedSlot(12);
    const { ctx, texts } = recorder();
    handler.renderAxisLabels(ctx, viewport, theme, bars);
    expect(texts).toHaveLength(1);
  });

  it('gives way to the pointer, and draws nothing once cleared', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.setSyncedSlot(12);
    handler.onPointerMove({ x: 204, y: 150 });
    const pointer = recorder();
    handler.render(pointer.ctx, viewport, theme);
    expect(pointer.lines.map((l) => l[0])).toEqual([204.5, 0]); // vertical at the pointer, then horizontal

    handler.onPointerLeave();
    handler.setSyncedSlot(null);
    const cleared = recorder();
    handler.render(cleared.ctx, viewport, theme);
    expect(cleared.lines).toEqual([]);
  });

  it('ignores a non-numeric slot', () => {
    const handler = new CrosshairHandler();
    handler.setSyncedSlot(Number.NaN);
    expect(handler.getSyncedSlot()).toBeNull();
  });
});

describe('CrosshairHandler over indicator panes', () => {
  /** Hover at (x, y) and report what the callback heard and what was drawn. */
  const hover = async (handler: CrosshairHandler, y: number, vp: ViewportState = viewport) => {
    const callback = vi.fn();
    handler.setCallback(callback);
    handler.setData(bars);
    handler.onPointerMove({ x: 124, y }); // over bar 12
    const { ctx, lines } = recorder();
    handler.render(ctx, vp, theme);
    await Promise.resolve();
    return { callback, lines };
  };

  it('reports the hovered bar over a pane below without drawing there', async () => {
    const handler = new CrosshairHandler();
    handler.setReportBounds({ top: 0, bottom: 400 }); // a 100 px pane under the 300 px price pane
    const { callback, lines } = await hover(handler, 360);
    expect(callback).toHaveBeenCalledWith(12, { x: 124, y: 360 });
    expect(lines).toEqual([]);
  });

  it('reports over a pane above the price pane too', async () => {
    const handler = new CrosshairHandler();
    handler.setReportBounds({ top: 0, bottom: 400 });
    const below = { ...viewport, chartRect: { x: 0, y: 100, width: 500, height: 300 } };
    const { callback } = await hover(handler, 50, below);
    expect(callback).toHaveBeenCalledWith(12, { x: 124, y: 50 });
  });

  it('stays quiet past the panes (time axis) and without panes', async () => {
    const bounded = new CrosshairHandler();
    bounded.setReportBounds({ top: 0, bottom: 400 });
    expect((await hover(bounded, 420)).callback).not.toHaveBeenCalled();
    expect((await hover(new CrosshairHandler(), 360)).callback).not.toHaveBeenCalled();
  });
});

describe('CrosshairHandler past the data', () => {
  // Bar 49 is centred at x = 394; the pointer at x = 454 is six slots past it.
  const shifted = { ...viewport, offset: 100 } as ViewportState;

  it('labels a slot past the newest bar with an extrapolated time by default', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.onPointerMove({ x: 454, y: 150 });
    const { ctx, texts } = recorder();
    handler.renderAxisLabels(ctx, shifted, theme, bars);
    expect(texts).toHaveLength(2);
  });

  it('gives no time there when bars are not evenly spaced in time', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.setTimesPastData(false);
    handler.onPointerMove({ x: 454, y: 150 });
    const { ctx, texts } = recorder();
    handler.renderAxisLabels(ctx, shifted, theme, bars);
    expect(texts).toHaveLength(1);

    handler.onPointerMove({ x: 384, y: 150 });
    const onBar = recorder();
    handler.renderAxisLabels(onBar.ctx, shifted, theme, bars);
    expect(onBar.texts).toHaveLength(2);
  });
});

describe('CrosshairHandler on daily bars', () => {
  const DAY = 86_400_000;
  const days = (first: number): OHLCBar[] =>
    Array.from({ length: 50 }, (_, i) => ({ time: first + i * DAY, open: 100, high: 101, low: 99, close: 100, volume: 1 }));
  const pill = (data: OHLCBar[], tz: string, exchange: string | null) => {
    const handler = new CrosshairHandler();
    handler.setData(data);
    handler.setTimezoneOffset(tz);
    handler.setExchangeTimeZone(exchange);
    handler.setSyncedSlot(2);
    const { ctx, texts } = recorder();
    handler.renderAxisLabels(ctx, viewport, theme, data);
    return texts[0];
  };

  it('dates a day built at the exchange’s midnight by the exchange’s date, in UTC and in New York', () => {
    // Ho Chi Minh City's 21 to 23 October, stamped at 17:00 UTC the day before.
    const vn = days(Date.UTC(2026, 9, 20, 17));
    expect(pill(vn, 'UTC', 'Asia/Ho_Chi_Minh')).toBe('Oct 23, 2026');
    expect(pill(vn, 'America/New_York', 'Asia/Ho_Chi_Minh')).toBe('Oct 23, 2026');
  });

  it('dates a day stamped at 00:00 UTC by the date it names, in New York too', () => {
    expect(pill(days(Date.UTC(2026, 9, 21)), 'America/New_York', null)).toBe('Oct 23, 2026');
  });
});

describe('CrosshairHandler.refresh', () => {
  it('reports the bar under the pointer again, though the pointer has not moved', async () => {
    const handler = new CrosshairHandler();
    const callback = vi.fn();
    handler.setCallback(callback);
    handler.setData(bars);
    handler.onPointerMove({ x: 124, y: 150 });
    handler.render(recorder().ctx, viewport, theme);
    await Promise.resolve();
    expect(callback).toHaveBeenCalledTimes(1);
    expect(handler.getReportedBarIndex()).toBe(12);
    // The same bar on the next frame: nothing new to report.
    handler.render(recorder().ctx, viewport, theme);
    await Promise.resolve();
    expect(callback).toHaveBeenCalledTimes(1);
    handler.refresh();
    await Promise.resolve();
    expect(callback).toHaveBeenCalledTimes(2);
    expect(callback.mock.calls[1]).toEqual(callback.mock.calls[0]);
  });

  it('reports nothing with no bar under the pointer', async () => {
    const handler = new CrosshairHandler();
    const callback = vi.fn();
    handler.setCallback(callback);
    handler.setData(bars);
    expect(handler.getReportedBarIndex()).toBeNull();
    handler.refresh();
    handler.onPointerMove({ x: 124, y: 150 });
    handler.render(recorder().ctx, viewport, theme);
    await Promise.resolve();
    handler.onPointerLeave();
    callback.mockClear();
    handler.refresh();
    await Promise.resolve();
    expect(callback).not.toHaveBeenCalled();
    expect(handler.getReportedBarIndex()).toBeNull();
  });
});

describe('CrosshairHandler.formatTime — what the time leaves out', () => {
  const timeOf = (series: OHLCBar[], index: number, tz: Parameters<CrosshairHandler['setTimezoneOffset']>[0] = 'UTC') => {
    const handler = new CrosshairHandler();
    handler.setData(series);
    handler.setTimezoneOffset(tz);
    return handler.formatTime(series[index].time, series);
  };
  const every = (stepMs: number, from: number, n = 20): OHLCBar[] =>
    Array.from({ length: n }, (_, i) => ({ time: from + i * stepMs, open: 1, high: 1, low: 1, close: 1, volume: 1 }));

  it('writes the seconds of bars less than a minute apart, on the minute too', () => {
    const fiveSeconds = every(5_000, Date.UTC(2026, 2, 15, 13, 30));
    expect(timeOf(fiveSeconds, 1)).toBe('Mar 15 13:30:05');
    expect(timeOf(fiveSeconds, 0)).toBe('Mar 15 13:30:00');
  });

  it('writes no seconds for bars a minute apart or more', () => {
    expect(timeOf(every(60_000, Date.UTC(2026, 2, 15, 13, 30)), 1)).toBe('Mar 15 13:31');
  });

  it('tells the step by the newest bars, as the card beside the crosshair does', () => {
    // A quiet open, minutes apart, then a bar every five seconds: the seconds are written.
    const quietOpen = every(180_000, Date.UTC(2026, 2, 15, 9), 10);
    const busy = every(5_000, Date.UTC(2026, 2, 15, 14, 30), 30);
    const series = [...quietOpen, ...busy];
    expect(timeOf(series, series.length - 1)).toBe('Mar 15 14:32:25');
    // Minute bars after one bar off the grid at the start: no seconds.
    const offGrid = [{ ...quietOpen[0], time: Date.UTC(2026, 2, 15, 8, 59, 30) }, ...every(60_000, Date.UTC(2026, 2, 15, 9), 30)];
    expect(timeOf(offGrid, 5)).toBe('Mar 15 09:04');
  });

  it('writes no seconds for a bar alone: nothing says how far apart its bars are', () => {
    expect(timeOf(every(5_000, Date.UTC(2026, 2, 15, 13, 30), 1), 0)).toBe('Mar 15 13:30');
  });

  it('tells the year in the chart’s time zone', () => {
    // 18:00 UTC on 31 December 2025 is 01:00 on 1 January 2026 at UTC+7: the newest bar's year, so unsaid.
    const overNewYear = every(3_600_000, Date.UTC(2025, 11, 31, 16), 10);
    expect(timeOf(overNewYear, 2, 420)).toBe('Jan 1 01:00');
    expect(timeOf(overNewYear, 0, 420)).toBe('Dec 31, 2025 23:00');
  });

  it('writes the year of a bar that is not of the newest bar’s year', () => {
    // Hourly bars across the new year: the old year's say so, the newest year's do not.
    const overNewYear = every(3_600_000, Date.UTC(2025, 11, 31, 20), 10);
    expect(timeOf(overNewYear, 0)).toBe('Dec 31, 2025 20:00');
    expect(timeOf(overNewYear, 9)).toBe('Jan 1 05:00');
  });
});

describe('CrosshairHandler.formatTime', () => {
  it('writes a bar’s time as its pill does, a time formatter included', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.setTimezoneOffset('UTC');
    handler.setSyncedSlot(2);
    const { ctx, texts } = recorder();
    handler.renderAxisLabels(ctx, viewport, theme, bars);
    expect(handler.formatTime(bars[2].time, bars)).toBe(texts[0]);
    handler.setTimeFormatter((ms) => `t${ms}`);
    expect(handler.formatTime(bars[2].time, bars)).toBe(`t${bars[2].time}`);
  });
});

describe('CrosshairHandler cursor kinds', () => {
  it('starts as the cross, and keeps the kind set', () => {
    const handler = new CrosshairHandler();
    expect(handler.getCursor()).toBe('cross');
    handler.setCursor('dot');
    expect(handler.getCursor()).toBe('dot');
  });

  it.each(['cross', 'dot'] as const)('%s: draws both lines', (kind) => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.setCursor(kind);
    handler.onPointerMove({ x: 204, y: 150 });
    const { ctx, lines } = recorder();
    handler.render(ctx, viewport, theme);
    expect(lines.length).toBe(2);
  });

  it('arrow: draws no lines, but the price and time still follow the pointer on the axes', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.setCursor('arrow');
    handler.onPointerMove({ x: 204, y: 150 });
    const drawn = recorder();
    handler.render(drawn.ctx, viewport, theme);
    expect(drawn.lines).toEqual([]);
    const labels = recorder();
    handler.renderAxisLabels(labels.ctx, viewport, theme, bars);
    expect(labels.texts).toHaveLength(2);
  });

  it('arrow: a crosshair mirrored from another chart draws no line either', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.setCursor('arrow');
    handler.setSyncedSlot(12);
    const { ctx, lines } = recorder();
    handler.render(ctx, viewport, theme);
    expect(lines).toEqual([]);
  });

  it('shows the lines of a kind that draws them', () => {
    const handler = new CrosshairHandler();
    expect(handler.drawsLines()).toBe(true);
    handler.setCursor('arrow');
    expect(handler.drawsLines()).toBe(false);
    handler.setCursor('dot');
    handler.setMode('hidden');
    expect(handler.drawsLines()).toBe(false);
  });
});

describe('CrosshairHandler on a market with a price step', () => {
  const priceAt = (handler: CrosshairHandler) => {
    const { ctx, texts } = recorder();
    handler.renderAxisLabels(ctx, viewport, theme, bars);
    return texts[0];
  };

  it('writes the price under the pointer as the market has it: on its step', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    // 300 px for the prices from 110 down to 90: y 157 is 99.53.
    handler.onPointerMove({ x: 204, y: 157 });
    expect(priceAt(handler)).toBe('99.53');
    handler.setPriceRounding((price) => Math.round(price * 2) / 2);
    expect(priceAt(handler)).toBe('99.50');
    handler.onPointerMove({ x: 204, y: 161 });
    expect(priceAt(handler)).toBe('99.50');
    handler.onPointerMove({ x: 204, y: 147 });
    expect(priceAt(handler)).toBe('100.00');
  });

  it('writes the pointer’s own price again with no step told, or where the rounding gives none', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.onPointerMove({ x: 204, y: 157 });
    handler.setPriceRounding(() => Number.NaN);
    expect(priceAt(handler)).toBe('99.53');
    handler.setPriceRounding((price) => Math.round(price));
    expect(priceAt(handler)).toBe('100.00');
    handler.setPriceRounding(null);
    expect(priceAt(handler)).toBe('99.53');
  });

  it('leaves its line under the pointer: only what is written keeps to the step', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.setPriceRounding((price) => Math.round(price));
    handler.onPointerMove({ x: 204, y: 157 });
    const { ctx, lines } = recorder();
    handler.render(ctx, viewport, theme);
    // On the pointer's row of pixels (y 157), not on the row of the price written (100 is at y 150).
    expect(Math.abs(lines[1][1] - 157)).toBeLessThanOrEqual(0.5);
  });
});

describe('CrosshairHandler while a line is dragged to a price', () => {
  const at = () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.onPointerMove({ x: 204, y: 150 });
    return handler;
  };
  const drawn = (handler: CrosshairHandler) => {
    const lines = recorder();
    handler.render(lines.ctx, viewport, theme);
    const labels = recorder();
    handler.renderAxisLabels(labels.ctx, viewport, theme, bars);
    return { lines: lines.lines, texts: labels.texts };
  };

  it('draws no horizontal line and no price: the line dragged writes its own, a few pixels away', () => {
    const handler = at();
    const free = drawn(handler);
    expect(free.lines).toHaveLength(2);
    expect(free.texts).toHaveLength(2);
    let held = true;
    handler.setPriceHeld(() => held);
    const dragging = drawn(handler);
    // The vertical line and the time stay: the bar under the pointer is still told.
    expect(dragging.lines).toEqual([free.lines[0]]);
    expect(dragging.texts).toEqual([free.texts[1]]);
    // Let go: both are back at the next frame, with nothing told to the crosshair.
    held = false;
    expect(drawn(handler)).toEqual(free);
  });

  it('asks with where the pointer is, not the bar it snaps to: a tag starts between bars', () => {
    const handler = new CrosshairHandler();
    const asked = vi.fn(() => false);
    handler.setPriceHeld(asked);
    handler.onPointerMove({ x: 207, y: 150 });
    handler.render(recorder().ctx, viewport, theme);
    expect(asked).toHaveBeenCalledWith({ x: 207, y: 150 });
  });

  it('still reports the bar under the pointer', async () => {
    const handler = new CrosshairHandler();
    const callback = vi.fn();
    handler.setCallback(callback);
    handler.setData(bars);
    handler.setPriceHeld(() => true);
    handler.onPointerMove({ x: 204, y: 150 });
    handler.render(recorder().ctx, viewport, theme);
    await Promise.resolve();
    expect(callback).toHaveBeenCalledWith(20, expect.anything());
  });
});

describe('CrosshairHandler — a drawing’s span on the axes', () => {
  /** Records filled boxes as [x, y, w, h, colour] and the text with its colour. */
  function spanRecorder() {
    const boxes: (number | string)[][] = [];
    const texts: [string, string][] = [];
    const store: Record<string, unknown> = {};
    const ctx = new Proxy(store, {
      get: (target, prop) => {
        if (prop === 'measureText') return (t: string) => ({ width: t.length * 6 });
        if (prop === 'fillRect') return (x: number, y: number, w: number, h: number) => boxes.push([x, y, w, h, String(target.fillStyle)]);
        if (prop === 'fillText') return (t: string) => texts.push([t, String(target.fillStyle)]);
        if (prop in target) return target[prop as string];
        return () => {};
      },
      set: (target, prop, value) => { target[prop as string] = value; return true; },
    }) as unknown as CanvasRenderingContext2D;
    return { ctx, boxes, texts };
  }
  const main = { ...viewport, data: bars } as ViewportState;
  const span = (prices: number[], times: number[], on: ViewportState = main) => ({ prices, times, color: '#ff8800', viewport: on });

  it('tints the price axis between the two prices and labels each in the drawing’s colour', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    const { ctx, boxes, texts } = spanRecorder();
    handler.renderSpan(ctx, span([95, 105], []), main, theme, bars, 300);
    // 20 points over 300 px: 105 at y 75, 95 at y 225; the axis starts at x 500.
    expect(boxes.find((b) => b[0] === 500 && b[1] === 75 && b[3] === 150)?.[4]).toMatch(/rgba\(255, 136, 0, 0\.2\)/);
    expect(texts.map(([t]) => t)).toEqual(['95.00', '105.00']);
  });

  it('tints the time axis between the two times and labels each', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    const { ctx, boxes, texts } = spanRecorder();
    handler.renderSpan(ctx, span([], [bars[10].time, bars[20].time]), main, theme, bars, 300);
    // Bar 10 centred at x 104, bar 20 at x 204; the time axis starts at y 300.
    expect(boxes.some((b) => b[0] === 104 && b[1] === 300 && b[2] === 100)).toBe(true);
    expect(texts).toHaveLength(2);
  });

  // Part of a "15" showed beside a drawing's time tag: only the crosshair's cleared the labels it covered.
  it('clears a time label its tag would half cover, and leaves one clear of it', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    const { ctx, boxes } = spanRecorder();
    // Bar 10's tag centred at x 104; one label from 120 to 140 runs under it, one from 300 to 320 does not.
    handler.renderSpan(ctx, span([], [bars[10].time]), main, theme, bars, 300, [{ left: 120, right: 140 }, { left: 300, right: 320 }]);
    const cleared = boxes.filter((b) => b[4] === theme.background).map((b) => b[0]);
    expect(cleared).toEqual([118]);
  });

  it('labels a price off the plot nowhere', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    const { ctx, texts } = spanRecorder();
    handler.renderSpan(ctx, span([95, 500], []), main, theme, bars, 300);
    expect(texts.map(([t]) => t)).toEqual(['95.00']);
  });
  it('writes a pane’s prices as the pane’s price at the pointer does', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    const pane = { ...main, priceRange: { min: 0, max: 100 } } as ViewportState;
    const { ctx, texts } = spanRecorder();
    handler.renderSpan(ctx, span([30, 70], [], pane), main, theme, bars, 300);
    expect(texts.map(([t]) => t)).toEqual(['30', '70']);
  });

  it('keeps a span’s tint under a time label the crosshair’s time clears', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.beginSpans();
    handler.renderSpan(spanRecorder().ctx, span([], [bars[10].time, bars[30].time]), main, theme, bars, 300);
    handler.onPointerMove({ x: 204, y: 150 });
    const { ctx, boxes } = spanRecorder();
    // A tick label at x 214–240, half under the crosshair's time pill at bar 20.
    handler.renderAxisLabels(ctx, main, theme, bars, 300, [], [{ left: 214, right: 240 }]);
    expect(boxes.some((b) => b[0] === 212 && /rgba\(255, 136, 0, 0\.2\)/.test(String(b[4])))).toBe(true);
  });

  it('forgets last frame’s tints once a frame starts with no span', () => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    handler.renderSpan(spanRecorder().ctx, span([], [bars[10].time, bars[30].time]), main, theme, bars, 300);
    handler.beginSpans();
    handler.onPointerMove({ x: 204, y: 150 });
    const { ctx, boxes } = spanRecorder();
    handler.renderAxisLabels(ctx, main, theme, bars, 300, [], [{ left: 214, right: 240 }]);
    expect(boxes.some((b) => /rgba\(255, 136, 0/.test(String(b[4])))).toBe(false);
  });
});

describe('CrosshairHandler: how far the pointer’s price is from the last', () => {
  const withChange = (on: boolean): Theme => ({ ...resolveChartTheme(DARK_THEME, 'candlestick', { 'crosshair.labelChange': on }) });
  const written = (handler: CrosshairHandler, on: ViewportState = viewport, t: Theme = withChange(true)) => {
    const { ctx, texts } = recorder();
    handler.renderAxisLabels(ctx, on, t, bars);
    // The price pill's texts: the time's is the last.
    return texts.slice(0, -1);
  };
  const at = (y: number) => {
    const handler = new CrosshairHandler();
    handler.setData(bars);
    // 300 px for the prices from 110 down to 90.
    handler.onPointerMove({ x: 204, y });
    return handler;
  };

  it('writes it under the price, signed, where the theme says so and a last price is known', () => {
    const above = at(135); // 101.00
    above.setChangeBase(() => 100);
    expect(written(above)).toEqual(['101.00', '+1.00%']);
    const below = at(165); // 99.00
    below.setChangeBase(() => 100);
    expect(written(below)).toEqual(['99.00', '\u22121.00%']);
    const same = at(150);
    same.setChangeBase(() => 100);
    expect(written(same)).toEqual(['100.00', '0.00%']);
  });

  it('writes the price alone with the key off, with no last price, or with one that is no price', () => {
    const handler = at(135);
    handler.setChangeBase(() => 100);
    expect(written(handler, viewport, withChange(false))).toEqual(['101.00']);
    expect(written(handler, viewport, DARK_THEME as Theme)).toEqual(['101.00']);
    for (const base of [null, 0, Number.NaN, -5]) {
      handler.setChangeBase(() => base);
      expect(written(handler), String(base)).toEqual(['101.00']);
    }
    handler.setChangeBase(null);
    expect(written(handler)).toEqual(['101.00']);
  });

  it('writes none with the last price switched off in the chart’s style', () => {
    const handler = at(135);
    handler.setChangeBase(() => 100);
    const hidden = resolveChartTheme(DARK_THEME, 'candlestick', { 'crosshair.labelChange': true, 'lastPrice.visible': false }) as Theme;
    expect(written(handler, viewport, hidden)).toEqual(['101.00']);
  });

  it('writes none on a scale that is in percent or indexed already', () => {
    const handler = at(135);
    handler.setChangeBase(() => 100);
    for (const scaleMode of ['percentage', 'indexedTo100'] as const) {
      expect(written(handler, { ...viewport, scaleMode, scaleBaseline: 100 } as ViewportState), scaleMode).toHaveLength(1);
    }
  });

  it('counts from the price as it is written: on the market’s step', () => {
    const handler = at(157); // 99.53
    handler.setChangeBase(() => 100);
    handler.setPriceRounding((price) => Math.round(price * 2) / 2);
    expect(written(handler)).toEqual(['99.50', '\u22120.50%']);
  });

  it('keeps its two lines on the plot by either edge, and inside the tag however wide the change', () => {
    for (const y of [0, 2, 298, 300]) {
      const handler = at(y);
      handler.setChangeBase(() => 100);
      const { ctx, textYs, clips } = recorder();
      handler.renderAxisLabels(ctx, viewport, withChange(true), bars);
      // The tag is 2 × 11 + 2 + 8 = 32 px tall: its lines are 6.5 px each side of its middle, which stays 16 px in.
      expect(Math.min(...textYs.slice(0, 2)), String(y)).toBeGreaterThanOrEqual(16 - 6.5);
      expect(Math.max(...textYs.slice(0, 2)), String(y)).toBeLessThanOrEqual(300 - 16 + 6.5);
      // What is written is cut at the tag: a change of four figures does not run over the chart's edge.
      expect(clips, String(y)).toHaveLength(1);
      const [, top, , height] = clips[0];
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top + height).toBeLessThanOrEqual(300);
    }
    // A tag of one line is where the pointer is, as it was.
    const plain = at(2);
    const { ctx, textYs, clips } = recorder();
    plain.renderAxisLabels(ctx, viewport, withChange(false), bars);
    expect(textYs[0]).toBe(2);
    expect(clips).toHaveLength(0);
  });

  it('writes the percentage in the chart’s locale', () => {
    const handler = at(135);
    handler.setChangeBase(() => 100);
    handler.setLocale('de-DE');
    expect(written(handler)[1]).toBe('+1,00%');
  });
});

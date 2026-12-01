import { describe, it, expect } from 'vitest';
import type { IndicatorOutput, IndicatorPlot, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { paneLogRange, paneValueRange, renderPlots } from '../plots.js';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';

/** Records the points paths go through, and the rectangles drawn. */
function recorder() {
  const points: { x: number; y: number }[] = [];
  const at = (x: number, y: number) => void points.push({ x, y });
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, lineJoin: '', lineCap: '',
    beginPath() {}, closePath() {}, fill() {}, stroke() {}, setLineDash() {}, save() {}, restore() {}, fillText() {},
    moveTo: at, lineTo: at, arc: at, rect: at, fillRect: at,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, points };
}

const BARS = Array.from({ length: 3 }, (_, i) => ({ time: i, open: 50, high: 60, low: 40, close: 55, volume: 1 }));
// 10 px a bar, centres at 4, 14, 24…; three bars and three empty slots in view; prices 0..100 over y 0..100.
const viewport = {
  visibleRange: { from: 0, to: 2 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 60, height: 100 }, data: BARS,
} as unknown as ViewportState;
const style = { colors: ['#a', '#b'], lineWidths: [1.5], opacity: 1 };
const line: IndicatorPlot = { key: 'v', title: 'V', color: 0 };
const out = (series: (IndicatorValue | null)[], ahead?: (IndicatorValue | null)[]): IndicatorOutput => ({
  values: new Map(series.flatMap((v, i) => (v ? [[i, v] as [number, IndicatorValue]] : []))),
  series,
  ...(ahead ? { ahead } : {}),
});
const xs = (points: { x: number }[]) => [...new Set(points.map((p) => Math.round(p.x * 1e6) / 1e6))].sort((a, b) => a - b);

describe('values past the last bar (`ahead`)', () => {
  it('carry a line on over the empty slots, one a slot', () => {
    const { ctx, points } = recorder();
    renderPlots(ctx, out([{ v: 10 }, { v: 20 }, { v: 30 }], [{ v: 40 }, { v: 50 }]), viewport, style, [line]);
    expect(xs(points)).toEqual([4, 14, 24, 34, 44]);
    expect(points.at(-1)).toMatchObject({ x: 44, y: 50 });
  });

  it('are drawn when the bars are all off the left, and not when the last bar is off the right', () => {
    const after = recorder();
    renderPlots(after.ctx, out([null, null, { v: 30 }], [{ v: 40 }, { v: 50 }, { v: 60 }]), { ...viewport, offset: 40, visibleRange: { from: 4, to: 2 } }, style, [line]);
    // The last of the three is bar 5: 54 px less the offset.
    expect(Math.max(...after.points.map((p) => p.x))).toBe(14);
    const before = recorder();
    const series = Array.from({ length: 20 }, () => ({ v: 10 }));
    renderPlots(before.ctx, out(series, [{ v: 90 }]), { ...viewport, visibleRange: { from: 0, to: 6 }, data: undefined } as ViewportState, style, [line]);
    expect(before.points.some((p) => p.y === 10)).toBe(false);
  });

  it('are shaded between, and marked where a mark needs no bar', () => {
    const fills = recorder();
    renderPlots(fills.ctx, out([{ a: 10, b: 20 }], [{ a: 10, b: 20 }, { a: 10, b: 20 }]), { ...viewport, visibleRange: { from: 0, to: 0 } }, style, [], [{ between: ['a', 'b'], color: 1 }]);
    expect(xs(fills.points)).toEqual([4, 14, 24]);
    const plot = (position: IndicatorPlot['position']): IndicatorPlot => ({ key: 'm', title: 'M', color: 0, kind: 'markers', shape: 'square', position });
    const marks = recorder();
    renderPlots(marks.ctx, out([null, null, null], [{ m: 1 }]), viewport, style, [plot('top')]);
    expect(marks.points.length).toBeGreaterThan(0);
    for (const position of ['aboveBar', 'belowBar'] as const) {
      const none = recorder();
      renderPlots(none.ctx, out([null, null, null], [{ m: 1 }]), viewport, style, [plot(position)]);
      expect(none.points).toEqual([]);
    }
  });

  it('count on the scale while the last bar is in range', () => {
    const output = out([{ v: 10 }, { v: 20 }, { v: 30 }], [{ v: 90 }]);
    expect(paneValueRange(output, 0, 2, { keys: ['v'] })!.max).toBeGreaterThan(90);
    expect(paneValueRange(output, 0, 1, { keys: ['v'] })!.max).toBeLessThan(40);
    expect((paneLogRange(output, 0, 2, { keys: ['v'] }) as { max: number }).max).toBeGreaterThan(90);
  });

  it('count on the price scale as an overlay, and stay with an output read from another line', () => {
    class Ahead extends IndicatorBase {
      readonly descriptor = { id: 'ahead', name: 'Ahead', placement: 'overlay' as const, defaultConfig: { source: 'close' }, inputs: { source: { source: true } }, plots: [line] };
      calculate(data: readonly { time: number; close: number }[]): IndicatorOutput {
        return { values: new IndicatorValueMap(), series: data.map((bar) => ({ v: bar.close })), ahead: [{ v: 500 + data.length }] };
      }
      update(data: readonly { time: number; close: number }[]): IndicatorOutput {
        return { ...this.calculate(data), ahead: [{ v: 900 }] };
      }
    }
    class Late extends IndicatorBase {
      readonly descriptor = { id: 'late', name: 'Late', placement: 'overlay' as const, defaultConfig: {}, plots: [line] };
      calculate(data: readonly { close: number }[]): IndicatorOutput {
        return { values: new IndicatorValueMap(), series: data.map((bar, i) => (i === 0 ? null : { v: bar.close })) };
      }
      update(data: readonly { close: number }[]): IndicatorOutput {
        return this.calculate(data);
      }
    }
    const engine = new IndicatorEngine();
    engine.register(new Ahead());
    engine.register(new Late());
    const late = engine.addIndicator('late', {}, BARS);
    const id = engine.addIndicator('ahead', { source: `ind:${late}:v` }, BARS);
    expect(engine.getOutput(id)!.ahead).toEqual([{ v: 502 }]);
    expect(engine.getOverlayPriceRange(0, 2)!.max).toBe(502);
    expect(engine.getOverlayPriceRange(0, 1)!.max).toBe(55);
    engine.recalculateFrom([...BARS.slice(0, 2), { ...BARS[2], close: 56 }], 2);
    expect(engine.getOutput(id)!.ahead).toEqual([{ v: 900 }]);
  });
});

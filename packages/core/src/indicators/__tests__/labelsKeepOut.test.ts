import { describe, it, expect } from 'vitest';
import type { DataSeries, IndicatorDescriptor, IndicatorDrawing, IndicatorOutput, IndicatorValue, Rect, ViewportState } from '@tradecanvas/commons';
import { renderIndicatorDrawings } from '../indicatorDrawings.js';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorEngine } from '../IndicatorEngine.js';

interface Written { text: string; x: number; y: number }

/** A context that draws nothing and keeps where each text was written. */
function recorder() {
  const written: Written[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, key) {
      if (key === 'fillText') return (text: string, x: number, y: number) => { written.push({ text, x, y }); };
      if (key === 'measureText') return (s: string) => ({ width: s.length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
      if (key === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      if (key in target) return target[key];
      return () => undefined;
    },
    set(target, key, value) { target[key] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, written };
}

// 10 px per bar from x 4 (bar 0's middle); values 0..100 over y 100..0; the pane 100 px wide.
const viewport = {
  visibleRange: { from: 0, to: 9 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 100, height: 100 },
} as ViewportState;
const style = { colors: ['#first'], lineWidths: [1.5], opacity: 1 };

/** The legend's rows: the top-left of the plot, 60 px wide and 30 px down. */
const LEGEND: Rect = { x: 0, y: 0, width: 60, height: 30 };

const drawn = (drawings: IndicatorDrawing[], keepOut?: readonly Rect[]): Written[] => {
  const r = recorder();
  renderIndicatorDrawings(r.ctx, drawings, viewport, style, 11, undefined, undefined, undefined, keepOut);
  return r.written;
};

// A label above a high near the plot's top-left drew under the price legend, whose words wrote
// over it: only an indicator's tables kept clear of the legend.
describe('an indicator’s labels and the price legend', () => {
  it('turns a label under its point when above it is behind the legend', () => {
    const at = { bar: 2, value: 65 }; // x 24, y 35: room above it, all of it under the legend
    expect(drawn([{ kind: 'label', at, text: 'PH' }])[0].y).toBeLessThan(35);
    const [label] = drawn([{ kind: 'label', at, text: 'PH' }], [LEGEND]);
    expect(label.y).toBeGreaterThan(35);
  });

  it('puts it beside its point when above and below are both behind it', () => {
    const tall: Rect = { x: 0, y: 0, width: 26, height: 100 };
    const [label] = drawn([{ kind: 'label', at: { bar: 2, value: 50 }, text: 'PH' }], [tall]);
    expect(label.x).toBeGreaterThan(26);
  });

  it('turns a label asked on its point’s left, behind the legend, to its right', () => {
    // x 64: its left (37 to 59) is behind the legend, its right clear.
    const [label] = drawn([{ kind: 'label', at: { bar: 6, value: 80 }, text: 'PH', position: 'left' }], [LEGEND]);
    expect(label.x).toBeGreaterThan(64);
  });

  it('moves the words alone, with no bubble, as it moves a bubble', () => {
    const [label] = drawn([{ kind: 'label', at: { bar: 2, value: 65 }, text: 'PH', style: 'text' }], [LEGEND]);
    expect(label.y).toBeGreaterThan(35);
  });

  it('does not put it beside its point where the pane’s edge would push it off it', () => {
    // Above and below are behind a box down the pane’s left; its left is off the pane: its right it is.
    const strip: Rect = { x: 0, y: 0, width: 6, height: 100 };
    const [label] = drawn([{ kind: 'label', at: { bar: 0, value: 50 }, text: 'PH' }], [strip]);
    expect(label.x).toBeGreaterThan(4);
  });

  it('leaves a label where it was asked when it is clear of the legend', () => {
    const at = { bar: 8, value: 65 }; // x 84: right of the legend
    expect(drawn([{ kind: 'label', at, text: 'PH' }], [LEGEND])).toEqual(drawn([{ kind: 'label', at, text: 'PH' }]));
  });

  it('puts it under the legend’s foot, at its point, when every side of its point is behind it', () => {
    // A deep legend over the point and both sides of it, as on a phone with many indicators.
    const deep: Rect = { x: 0, y: 0, width: 80, height: 60 };
    const [label] = drawn([{ kind: 'label', at: { bar: 2, value: 50 }, text: 'PH' }], [deep]);
    expect(label.y).toBeGreaterThan(60);
    expect(label.x).toBe(24);
  });

  it('puts two labels moved under the legend one under the other, not on each other', () => {
    const deep: Rect = { x: 0, y: 0, width: 80, height: 50 };
    const [first, second] = drawn([
      { kind: 'label', at: { bar: 2, value: 60 }, text: 'PH' },
      { kind: 'label', at: { bar: 3, value: 62 }, text: 'PL' },
    ], [deep]);
    expect(first.y).toBeGreaterThan(50);
    // Each bubble is 17 px high, with 4 px between: the second starts under the first.
    expect(second.y - first.y).toBeGreaterThanOrEqual(17 + 4);
  });

  it('does not take a label away from a point in view, its sides all covered', () => {
    // The point (x 44) between two boxes that cover every side of it, the point itself clear.
    const sides: Rect[] = [{ x: 0, y: 0, width: 40, height: 60 }, { x: 60, y: 0, width: 40, height: 60 }];
    const at = { bar: 4, value: 50 };
    expect(drawn([{ kind: 'label', at, text: 'PH' }], sides)).toEqual(drawn([{ kind: 'label', at, text: 'PH' }]));
  });

  it('leaves it as asked when every side is behind the legend and there is no room under it', () => {
    const all: Rect = { x: 0, y: 0, width: 100, height: 100 };
    const at = { bar: 5, value: 50 };
    expect(drawn([{ kind: 'label', at, text: 'PH' }], [all])).toEqual(drawn([{ kind: 'label', at, text: 'PH' }]));
  });
});

/** Writes a label above a high near the top-left. */
class LabelledHigh extends IndicatorBase {
  descriptor: IndicatorDescriptor = {
    id: 'labelledHigh', name: 'High', placement: 'overlay', defaultConfig: {},
    plots: [{ key: 'v', title: 'V', color: 0 }],
  };

  calculate(data: DataSeries): IndicatorOutput {
    const series: IndicatorValue[] = data.map((b) => ({ v: b.close }));
    return { values: new Map(data.map((b, i) => [b.time, series[i]])), series, drawings: [{ kind: 'label', at: { bar: 2, value: 65 }, text: 'PH' }] };
  }
}

describe('a price-pane indicator’s labels, drawn by the engine', () => {
  const BARS = Array.from({ length: 10 }, (_, time) => ({ time, open: 50, high: 60, low: 40, close: 50, volume: 1 }));

  it('keep clear of the boxes the chart keeps out, as its tables do', () => {
    const engine = new IndicatorEngine();
    engine.register(new LabelledHigh());
    engine.addIndicator('labelledHigh', {}, BARS);
    engine.setKeepOut(() => [LEGEND]);
    const r = recorder();
    for (const draw of engine.overlayDraws({ ...viewport, data: BARS } as ViewportState)) draw(r.ctx);
    expect(r.written.find((w) => w.text === 'PH')!.y).toBeGreaterThan(35);
  });

  it('of two indicators, moved under the legend, sit one under the other, not on each other', () => {
    class Second extends LabelledHigh {
      descriptor: IndicatorDescriptor = { ...this.descriptor, id: 'labelledSecond' };
      calculate(data: DataSeries): IndicatorOutput {
        return { ...super.calculate(data), drawings: [{ kind: 'label', at: { bar: 3, value: 62 }, text: 'PL' }] };
      }
    }
    const engine = new IndicatorEngine();
    engine.register(new LabelledHigh());
    engine.register(new Second());
    engine.addIndicator('labelledHigh', {}, BARS);
    engine.addIndicator('labelledSecond', {}, BARS);
    // A legend deep enough to cover both points (x 24, y 35 and x 34, y 38) and every side of them.
    engine.setKeepOut(() => [{ x: 0, y: 0, width: 80, height: 50 }]);
    const r = recorder();
    for (const draw of engine.overlayDraws({ ...viewport, data: BARS } as ViewportState)) draw(r.ctx);
    const first = r.written.find((w) => w.text === 'PH')!;
    const second = r.written.find((w) => w.text === 'PL')!;
    expect(first.y).toBeGreaterThan(50);
    expect(second.y - first.y).toBeGreaterThanOrEqual(17 + 4);
  });

  it('ask the chart for the legend’s boxes once a frame, not once an indicator', () => {
    const engine = new IndicatorEngine();
    engine.register(new LabelledHigh());
    engine.addIndicator('labelledHigh', {}, BARS);
    engine.addIndicator('labelledHigh', {}, BARS);
    let asked = 0;
    engine.setKeepOut(() => { asked++; return [LEGEND]; });
    const r = recorder();
    for (const draw of engine.overlayDraws({ ...viewport, data: BARS } as ViewportState)) draw(r.ctx);
    expect(asked).toBe(1);
  });

  it('in a pane of its own, are not moved for the price legend', () => {
    class InPane extends LabelledHigh {
      descriptor: IndicatorDescriptor = { ...this.descriptor, id: 'labelledPane', placement: 'panel' };
    }
    const engine = new IndicatorEngine();
    engine.register(new InPane());
    const id = engine.addIndicator('labelledPane', {}, BARS);
    engine.setKeepOut(() => [LEGEND]);
    const r = recorder();
    engine.renderPanel(r.ctx, id, { ...viewport, data: BARS } as ViewportState);
    expect(r.written.find((w) => w.text === 'PH')!.y).toBeLessThan(35);
  });
});

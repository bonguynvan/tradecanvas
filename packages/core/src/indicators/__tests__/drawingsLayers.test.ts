import { describe, it, expect } from 'vitest';
import type { DataSeries, IndicatorDescriptor, IndicatorOutput, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorEngine } from '../IndicatorEngine.js';

const BARS = [0, 1, 2, 3].map((time) => ({ time, open: 50, high: 60, low: 40, close: 55, volume: 1 }));
const viewport = {
  visibleRange: { from: 0, to: 3 }, priceRange: { min: 0, max: 100 },
  barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 40, height: 100 }, data: BARS,
} as ViewportState;

/** A context that draws nothing and counts the text written. */
function counter() {
  let texts = 0;
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, key) {
      if (key === 'fillText') return () => { texts++; };
      if (key === 'measureText') return (s: string) => ({ width: s.length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
      if (key === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      if (key in target) return target[key];
      return () => undefined;
    },
    set(target, key, value) { target[key] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, texts: () => texts };
}

/** Paints its bars and writes two labels: its drawings belong to its front pass alone. */
class PaintedWithLabels extends IndicatorBase {
  descriptor: IndicatorDescriptor = {
    id: 'paintedLabels', name: 'Painted', placement: 'overlay', defaultConfig: {},
    plots: [{ key: 'v', title: 'V', color: 0 }, { key: 'bc', title: 'B', color: 1, kind: 'barColor' }],
  };

  calculate(data: DataSeries): IndicatorOutput {
    const series: IndicatorValue[] = data.map((b) => ({ v: b.close, bc: 1 }));
    return {
      values: new Map(data.map((b, i) => [b.time, series[i]])),
      series,
      drawings: [
        { kind: 'label', at: { bar: 1, value: 60 }, text: 'PH' },
        { kind: 'label', at: { bar: 2, value: 40 }, text: 'PL' },
      ],
    };
  }
}

// An indicator that paints bars was drawn in two passes, the bars' and the front, and its labels,
// boxes and fills were drawn in both: twice over, a translucent fill darker, and the first under
// the other indicators' lines.
describe('an indicator’s own drawings, with its bars painted', () => {
  it('are drawn once a frame, in its front pass, not in the bars’ pass', () => {
    const engine = new IndicatorEngine();
    engine.register(new PaintedWithLabels());
    engine.addIndicator('paintedLabels', {}, BARS);
    const { ctx, texts } = counter();
    for (const draw of engine.overlayDraws(viewport, undefined, 'bars')) draw(ctx);
    expect(texts()).toBe(0);
    for (const draw of engine.overlayDraws(viewport)) draw(ctx);
    expect(texts()).toBe(2);
  });
});

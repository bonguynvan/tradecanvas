import { describe, it, expect } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import {
  AreaRenderer, BarRenderer, BaselineRenderer, CandlestickRenderer, ColumnsRenderer, DotsRenderer, EquivolumeRenderer,
  FootprintRenderer, HLCAreaRenderer, HLCBarRenderer, HiLoRenderer, HollowCandleRenderer, KagiRenderer, LineRenderer,
  LineWithMarkersRenderer, PointAndFigureRenderer, RenkoRenderer, SplineRenderer, StepAreaRenderer, StepLineRenderer,
  VolumeCandleRenderer, type ChartRendererInterface,
} from '../index.js';

const bar = (time: number, open: number, close: number): OHLCBar => ({ time, open, high: Math.max(open, close) + 1, low: Math.min(open, close) - 1, close, volume: 10 });
/** A bar that opened on a gap over the close before and sold off: down from its open, up from the close before. */
const GAP_SOLD = [bar(1, 80, 90), bar(2, 100, 96)];
/** The other way: opened under the close before and rose, still under it. */
const DIP_BOUGHT = [bar(1, 90, 80), bar(2, 70, 76)];

describe('whether a renderer draws a bar as risen', () => {
  const fromOpen: [string, ChartRendererInterface][] = [
    ['candles', new CandlestickRenderer()],
    ['bars', new BarRenderer()],
    ['volume candles', new VolumeCandleRenderer()],
    ['high-low', new HiLoRenderer()],
    ['footprint', new FootprintRenderer()],
    ['Renko', new RenkoRenderer()],
    ['Kagi', new KagiRenderer()],
    ['point and figure', new PointAndFigureRenderer()],
  ];
  it.each(fromOpen)('%s: from its open', (_name, renderer) => {
    expect(renderer.rises?.(GAP_SOLD, 1)).toBe(false);
    expect(renderer.rises?.(DIP_BOUGHT, 1)).toBe(true);
    // Level with its open is up, as it is drawn.
    expect(renderer.rises?.([bar(1, 80, 90), bar(2, 95, 95)], 1)).toBe(true);
  });

  const fromCloseBefore: [string, ChartRendererInterface][] = [
    ['hollow candles', new HollowCandleRenderer()],
    ['columns', new ColumnsRenderer()],
    ['HLC bars', new HLCBarRenderer()],
    ['equivolume', new EquivolumeRenderer()],
  ];
  it.each(fromCloseBefore)('%s: from the close before', (_name, renderer) => {
    expect(renderer.rises?.(GAP_SOLD, 1)).toBe(true);
    expect(renderer.rises?.(DIP_BOUGHT, 1)).toBe(false);
    expect(renderer.rises?.([bar(1, 80, 90), bar(2, 95, 90)], 1)).toBe(true);
  });

  it('the first bar, with no close before: columns and HLC bars from its open, hollow candles and equivolume up', () => {
    const fell = [bar(1, 100, 96)];
    expect(new ColumnsRenderer().rises(fell, 0)).toBe(false);
    expect(new HLCBarRenderer().rises(fell, 0)).toBe(false);
    expect(new HollowCandleRenderer().rises(fell, 0)).toBe(true);
    expect(new EquivolumeRenderer().rises(fell, 0)).toBe(true);
  });

  const noBars: [string, ChartRendererInterface][] = [
    ['line', new LineRenderer()],
    ['area', new AreaRenderer()],
    ['baseline', new BaselineRenderer()],
    ['HLC area', new HLCAreaRenderer()],
    ['step line', new StepLineRenderer()],
    ['line with markers', new LineWithMarkersRenderer()],
    ['dots', new DotsRenderer()],
    ['step area', new StepAreaRenderer()],
    ['spline', new SplineRenderer()],
  ];
  it.each(noBars)('%s: says nothing, having no bars in two colours', (_name, renderer) => {
    expect(renderer.rises).toBeUndefined();
  });

  it('no bar there: nothing risen, nothing thrown', () => {
    expect(new CandlestickRenderer().rises([], 0)).toBe(false);
    expect(new HollowCandleRenderer().rises([], 0)).toBe(false);
    expect(new ColumnsRenderer().rises([], 0)).toBe(false);
    expect(new EquivolumeRenderer().rises([], 0)).toBe(false);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { AxisDragHandler } from '../AxisDragHandler.js';

describe('AxisDragHandler', () => {
  it('does not emit before crossing the drag threshold', () => {
    const onPrice = vi.fn();
    const onTime = vi.fn();
    const h = new AxisDragHandler(onPrice, onTime);

    h.begin('price', { x: 100, y: 100 });
    h.move({ x: 100, y: 102 }); // 2px — under threshold (3)

    expect(onPrice).not.toHaveBeenCalled();
  });

  it('drag down on price axis emits factor > 1 (expand range)', () => {
    const onPrice = vi.fn();
    const h = new AxisDragHandler(onPrice, vi.fn());

    h.begin('price', { x: 100, y: 100 });
    h.move({ x: 100, y: 130 }); // drag DOWN 30px

    expect(onPrice).toHaveBeenCalledTimes(1);
    const factor = onPrice.mock.calls[0][0];
    expect(factor).toBeGreaterThan(1);
  });

  it('says where the drag began with every step, so a chart with two price scales knows which was dragged', () => {
    const onPrice = vi.fn();
    const h = new AxisDragHandler(onPrice, vi.fn());

    h.begin('price', { x: 12, y: 100 });
    h.move({ x: 14, y: 130 });
    h.move({ x: 16, y: 160 });

    expect(onPrice.mock.calls.map((call) => call[1])).toEqual([{ x: 12, y: 100 }, { x: 12, y: 100 }]);
  });

  it('drag up on price axis emits factor < 1 (compress range)', () => {
    const onPrice = vi.fn();
    const h = new AxisDragHandler(onPrice, vi.fn());

    h.begin('price', { x: 100, y: 100 });
    h.move({ x: 100, y: 70 }); // drag UP 30px

    const factor = onPrice.mock.calls[0][0];
    expect(factor).toBeLessThan(1);
  });

  it('drag right on time axis emits factor > 1 (zoom out)', () => {
    const onTime = vi.fn();
    const h = new AxisDragHandler(vi.fn(), onTime);

    h.begin('time', { x: 100, y: 100 });
    h.move({ x: 130, y: 100 });

    const factor = onTime.mock.calls[0][0];
    expect(factor).toBeGreaterThan(1);
  });

  it('end() returns true only when a real drag occurred', () => {
    const h = new AxisDragHandler(vi.fn(), vi.fn());
    h.begin('price', { x: 100, y: 100 });
    expect(h.end()).toBe(false); // no movement → click, not drag

    h.begin('price', { x: 100, y: 100 });
    h.move({ x: 100, y: 130 });
    expect(h.end()).toBe(true);
  });
});

describe('AxisDragHandler — the wheel over the price axis', () => {
  const dragged = (dy: number): number => {
    const onPrice = vi.fn();
    const h = new AxisDragHandler(onPrice, vi.fn());
    h.begin('price', { x: 0, y: 100 });
    h.move({ x: 0, y: 100 + dy });
    return onPrice.mock.calls[0][0];
  };

  it('scales a notch down as a drag of 15 px down does: more prices on view', () => {
    const onPrice = vi.fn();
    new AxisDragHandler(onPrice, vi.fn()).onWheel(100, { x: 390, y: 120 });
    expect(onPrice).toHaveBeenCalledTimes(1);
    expect(onPrice.mock.calls[0][0]).toBeCloseTo(dragged(15));
    expect(onPrice.mock.calls[0][0]).toBeGreaterThan(1);
  });

  it('scales a notch up the other way: fewer prices on view', () => {
    const onPrice = vi.fn();
    new AxisDragHandler(onPrice, vi.fn()).onWheel(-100, { x: 390, y: 120 });
    expect(onPrice.mock.calls[0][0]).toBeCloseTo(dragged(-15));
  });

  it('says where the pointer is, so a chart with two price scales knows which one', () => {
    const onPrice = vi.fn();
    new AxisDragHandler(onPrice, vi.fn()).onWheel(100, { x: 12, y: 120 });
    expect(onPrice.mock.calls[0][1]).toEqual({ x: 12, y: 120 });
  });

  it('scales a notch at most for one event', () => {
    const onPrice = vi.fn();
    new AxisDragHandler(onPrice, vi.fn()).onWheel(900, { x: 390, y: 120 });
    expect(onPrice.mock.calls[0][0]).toBeCloseTo(dragged(15));
  });

  it('does nothing for a wheel that went nowhere', () => {
    const onPrice = vi.fn();
    new AxisDragHandler(onPrice, vi.fn()).onWheel(0, { x: 390, y: 120 });
    expect(onPrice).not.toHaveBeenCalled();
  });

  it('leaves the time scale alone', () => {
    const onTime = vi.fn();
    new AxisDragHandler(vi.fn(), onTime).onWheel(100, { x: 390, y: 120 });
    expect(onTime).not.toHaveBeenCalled();
  });
});

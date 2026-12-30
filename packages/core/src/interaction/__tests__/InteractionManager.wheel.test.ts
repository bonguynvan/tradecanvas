// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ViewportState } from '@tradecanvas/commons';
import { InteractionManager } from '../InteractionManager.js';
import { PanHandler } from '../PanHandler.js';
import type { ZoomHandler } from '../ZoomHandler.js';
import type { AxisDragHandler } from '../AxisDragHandler.js';

let el: HTMLDivElement;
let im: InteractionManager;
let pan: ReturnType<typeof vi.fn>;
let zoom: ReturnType<typeof vi.fn>;
let scalePrice: ReturnType<typeof vi.fn>;
// A 400×300 chart: the plot is 340×260, the price axis the 60 px on its right, the time axis the 40 px under it.
const vp = { chartRect: { x: 0, y: 0, width: 340, height: 260 } } as ViewportState;
const IN_PLOT = { clientX: 100, clientY: 100 };
const ON_PRICE_AXIS = { clientX: 370, clientY: 100 };
const ON_TIME_AXIS = { clientX: 100, clientY: 280 };
const LINES = 1;

const wheel = (init: WheelEventInit): WheelEvent => {
  const e = new WheelEvent('wheel', { cancelable: true, bubbles: true, ...init });
  el.dispatchEvent(e);
  return e;
};

const withAxes = () => {
  im.setAxisDragHandler({ onWheel: scalePrice, isActive: () => false } as unknown as AxisDragHandler, () => vp);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  el = document.createElement('div');
  document.body.appendChild(el);
  el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300, x: 0, y: 0, toJSON: () => ({}) });
  pan = vi.fn();
  zoom = vi.fn();
  scalePrice = vi.fn();
  im = new InteractionManager(el);
  im.setPanHandler(new PanHandler(pan));
  im.setZoomHandler({ onWheel: zoom, onPinch: vi.fn() } as unknown as ZoomHandler);
  im.attach();
});

afterEach(() => {
  im.detach();
  el.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('InteractionManager — the wheel', () => {
  it('zooms the time scale about the pointer, and keeps the page still', () => {
    const e = wheel({ deltaY: 100, ...IN_PLOT });
    expect(zoom).toHaveBeenCalledWith(100, { x: 100, y: 100 });
    expect(pan).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(true);
  });

  it('moves the chart with a sideways wheel or swipe, without zooming', () => {
    const e = wheel({ deltaX: 40, ...IN_PLOT });
    expect(pan).toHaveBeenCalledWith(40, 0);
    expect(zoom).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(true);
  });

  it('moves the chart with Shift and the wheel', () => {
    wheel({ deltaY: 100, shiftKey: true, ...IN_PLOT });
    expect(pan).toHaveBeenCalledWith(100, 0);
    expect(zoom).not.toHaveBeenCalled();
  });

  it('does not zoom on the up and down of a sideways swipe', () => {
    wheel({ deltaX: 40, ...IN_PLOT });
    wheel({ deltaX: 40, deltaY: 5, ...IN_PLOT });
    expect(zoom).not.toHaveBeenCalled();
    expect(pan).toHaveBeenCalledTimes(2);
  });

  it('keeps a sideways swipe’s stray up or down from the page, and does nothing with it', () => {
    wheel({ deltaX: 40, ...IN_PLOT });
    const stray = wheel({ deltaY: 4, ...IN_PLOT });
    expect(stray.defaultPrevented).toBe(true);
    expect(zoom).not.toHaveBeenCalled();
    expect(pan).toHaveBeenCalledTimes(1);
  });

  it('keeps the sideways stray of a swipe up or down from the page, too', () => {
    wheel({ deltaY: 40, ...IN_PLOT });
    const stray = wheel({ deltaX: 4, ...IN_PLOT });
    expect(stray.defaultPrevented).toBe(true);
    expect(pan).not.toHaveBeenCalled();
    expect(zoom).toHaveBeenCalledTimes(1);
  });

  it('zooms on a pinch that comes right after a sideways swipe', () => {
    wheel({ deltaX: 300, ...IN_PLOT });
    const pinch = wheel({ deltaY: -8, ctrlKey: true, ...IN_PLOT });
    expect(zoom).toHaveBeenCalledWith(-8, { x: 100, y: 100 });
    expect(pinch.defaultPrevented).toBe(true);
  });

  it('zooms a notch for a notch told in lines', () => {
    wheel({ deltaY: 3, deltaMode: LINES, ...IN_PLOT });
    expect(zoom.mock.calls[0][0]).toBeCloseTo(100);
  });

  it('scales the price over the price axis, and leaves the time scale', () => {
    withAxes();
    const e = wheel({ deltaY: 100, ...ON_PRICE_AXIS });
    expect(scalePrice).toHaveBeenCalledWith(100, { x: 370, y: 100 });
    expect(zoom).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(true);
  });

  it('zooms the time scale over the time axis', () => {
    withAxes();
    wheel({ deltaY: 100, ...ON_TIME_AXIS });
    expect(zoom).toHaveBeenCalledTimes(1);
    expect(scalePrice).not.toHaveBeenCalled();
  });

  it('zooms the time scale beside a pane under the price pane, whose axis scales nothing', () => {
    im.setAxisStrips(() => ({ plot: vp.chartRect, timeAxisTop: 290, left: { width: 0, scales: false } }));
    withAxes();
    wheel({ deltaY: 100, clientX: 370, clientY: 275 });
    expect(zoom).toHaveBeenCalledTimes(1);
    expect(scalePrice).not.toHaveBeenCalled();
  });

  it('zooms the time scale over the price axis of a chart whose axes do not scale', () => {
    wheel({ deltaY: 100, ...ON_PRICE_AXIS });
    expect(zoom).toHaveBeenCalledTimes(1);
  });
});

describe('InteractionManager — the wheel on a chart that does only one of the two', () => {
  it('leaves a sideways wheel to the page where the chart does not pan', () => {
    im.detach();
    const fixed = new InteractionManager(el);
    fixed.setZoomHandler({ onWheel: zoom, onPinch: vi.fn() } as unknown as ZoomHandler);
    fixed.attach();
    const e = wheel({ deltaX: 40, ...IN_PLOT });
    expect(e.defaultPrevented).toBe(false);
    expect(zoom).not.toHaveBeenCalled();
    fixed.detach();
  });

  it('leaves the wheel to the page where the chart does not zoom, and still pans sideways', () => {
    im.detach();
    const noZoom = new InteractionManager(el);
    noZoom.setPanHandler(new PanHandler(pan));
    noZoom.attach();
    expect(wheel({ deltaY: 100, ...IN_PLOT }).defaultPrevented).toBe(false);
    expect(wheel({ deltaX: 40, ...IN_PLOT }).defaultPrevented).toBe(true);
    expect(pan).toHaveBeenCalledWith(40, 0);
    noZoom.detach();
  });
});

describe('InteractionManager — the wheel on a page that scrolls', () => {
  beforeEach(() => im.setPageScroll(true));

  it('leaves the plain wheel to the page, over the price axis too', () => {
    withAxes();
    const e = wheel({ deltaY: 100, ...ON_PRICE_AXIS });
    expect(e.defaultPrevented).toBe(false);
    expect(scalePrice).not.toHaveBeenCalled();
    expect(zoom).not.toHaveBeenCalled();
  });

  it('moves the chart with a sideways swipe, as a finger does', () => {
    const e = wheel({ deltaX: 40, ...IN_PLOT });
    expect(pan).toHaveBeenCalledWith(40, 0);
    expect(e.defaultPrevented).toBe(true);
  });

  it('leaves a swipe on the slant to the page: only a plainly sideways one is the chart’s', () => {
    const e = wheel({ deltaX: 10, deltaY: 20, ...IN_PLOT });
    expect(e.defaultPrevented).toBe(false);
    expect(pan).not.toHaveBeenCalled();
  });

  it('leaves the sideways stray of a swipe up or down to the page', () => {
    wheel({ deltaY: 40, ...IN_PLOT });
    const stray = wheel({ deltaX: 4, ...IN_PLOT });
    expect(stray.defaultPrevented).toBe(false);
    expect(pan).not.toHaveBeenCalled();
  });

  it('keeps a sideways swipe’s stray up or down from the page', () => {
    wheel({ deltaX: 40, ...IN_PLOT });
    expect(wheel({ deltaY: 4, ...IN_PLOT }).defaultPrevented).toBe(true);
  });

  it('scales the price with Ctrl and the wheel over the price axis', () => {
    withAxes();
    wheel({ deltaY: 100, ctrlKey: true, ...ON_PRICE_AXIS });
    expect(scalePrice).toHaveBeenCalledTimes(1);
  });
});

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InteractionManager } from '../InteractionManager.js';
import type { AxisDragHandler } from '../AxisDragHandler.js';
import type { PaneResizeHandler } from '../PaneResizeHandler.js';
import type { Point, ViewportState } from '@tradecanvas/commons';

let el: HTMLDivElement;
let im: InteractionManager;
/** What the pane resize handler was told of the pointer: where it is, or null. */
let hovers: (Point | null)[];

const move = (x: number, y: number) => el.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true }));

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  el = document.createElement('div');
  document.body.appendChild(el);
  el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300, x: 0, y: 0, toJSON: () => ({}) });
  hovers = [];
  im = new InteractionManager(el);
  // The plot is 340 wide and 200 tall: the price axis to its right, a pane and the time axis under it.
  const vp = { chartRect: { x: 0, y: 0, width: 340, height: 200 } } as ViewportState;
  im.setAxisDragHandler({ isActive: () => false } as unknown as AxisDragHandler, () => vp);
  im.setPaneResizeHandler({
    hover: (pos: Point | null) => hovers.push(pos),
    cursorAt: (pos: Point) => (Math.abs(pos.y - 200) <= 4 ? 'ns-resize' : null),
    tryBegin: () => false,
    isActive: () => false,
    end() {},
  } as unknown as PaneResizeHandler);
  im.attach();
});

afterEach(() => {
  im.detach();
  el.remove();
  vi.unstubAllGlobals();
});

describe('InteractionManager: the divider under the pointer', () => {
  it('tells the pane resize handler where the pointer is over the plot', () => {
    move(100, 200);
    expect(hovers.at(-1)).toEqual({ x: 100, y: 200 });
    expect(el.style.cursor).toBe('ns-resize');
  });

  it('tells it the pointer is on no divider over the price axis, where a press scales the axis', () => {
    move(100, 200);
    move(380, 100);
    expect(hovers.at(-1)).toBeNull();
  });

  it('tells it so when the pointer goes onto a control laid over the chart, where a press is the control’s', () => {
    const button = document.createElement('button');
    el.appendChild(button);
    move(100, 200);
    button.dispatchEvent(new MouseEvent('mousemove', { clientX: 100, clientY: 204, bubbles: true }));
    expect(hovers.at(-1)).toBeNull();
  });

  it('tells it so over a marker that takes the press', () => {
    im.setSignalMarkerHitTest((pos) => (pos.y < 198 ? { id: 1 } : null), () => {});
    move(100, 200);
    expect(hovers.at(-1)).toEqual({ x: 100, y: 200 });
    move(100, 197);
    expect(hovers.at(-1)).toBeNull();
    expect(el.style.cursor).toBe('pointer');
  });

  it('tells it so when the pointer leaves the chart', () => {
    move(100, 200);
    el.dispatchEvent(new MouseEvent('mouseleave'));
    expect(hovers.at(-1)).toBeNull();
  });
});

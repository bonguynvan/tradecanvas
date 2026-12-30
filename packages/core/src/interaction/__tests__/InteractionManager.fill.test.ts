// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InteractionManager } from '../InteractionManager.js';
import { PanHandler } from '../PanHandler.js';
import type { ZoomHandler } from '../ZoomHandler.js';
import { DrawingManager } from '../../drawings/DrawingManager.js';
import { RectangleTool } from '../../drawings/tools/Rectangle.js';
import { defaultStyle, drawing, unitViewport } from '../../drawings/__tests__/fixtures.js';

/** Longer than a finger rests before its menu opens. */
const HELD_MS = 1000;

let el: HTMLDivElement;
let im: InteractionManager;
let drawings: DrawingManager;
let pan: ReturnType<typeof vi.fn>;
let menus: string[];
let opened: string[];

/** In the filled box (x 55 to 255, y 20 to 80), far from its border; and on its top border, off its handles. */
const INSIDE = [130, 55] as const;
const ON_BORDER = [100, 20] as const;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  el = document.createElement('div');
  document.body.appendChild(el);
  el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1060, bottom: 130, width: 1060, height: 130, x: 0, y: 0, toJSON: () => ({}) });
  pan = vi.fn();
  menus = [];
  opened = [];
  drawings = new DrawingManager();
  drawings.register(new RectangleTool());
  drawings.setDrawings([
    drawing('rectangle', [{ time: 5, price: 20 }, { time: 25, price: 80 }], { id: 'box', style: { ...defaultStyle, fillColor: '#4c8dff' } }),
  ]);
  im = new InteractionManager(el);
  im.setPanHandler(new PanHandler(pan));
  im.setZoomHandler({ onWheel: vi.fn(), onPinch: vi.fn() } as unknown as ZoomHandler);
  im.setDrawingManager(drawings, () => unitViewport);
  im.setDrawingContextMenu((id) => menus.push(id));
  im.setDrawingDoubleClick((id) => opened.push(id));
  im.attach();
});

afterEach(() => {
  im.detach();
  el.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const mouse = (type: string, [x, y]: readonly [number, number], target: EventTarget = el) =>
  target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: type === 'contextmenu' ? 2 : 0, buttons: type === 'mousemove' ? 1 : 0, bubbles: true, cancelable: true }));

function touch(type: string, [x, y]: readonly [number, number]): void {
  const e = new Event(type, { bubbles: true, cancelable: true });
  const at = [{ clientX: x, clientY: y }];
  Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : at });
  Object.defineProperty(e, 'changedTouches', { value: at });
  el.dispatchEvent(e);
}

const anchors = () => JSON.stringify(drawings.getDrawings()[0].anchors);

describe('InteractionManager: the inside of a filled shape', () => {
  it('a mouse’s drag there pans the chart, and the shape stays where it is', () => {
    const before = anchors();
    mouse('mousedown', INSIDE);
    mouse('mousemove', [INSIDE[0] + 40, INSIDE[1]], document);
    mouse('mouseup', [INSIDE[0] + 40, INSIDE[1]], document);
    expect(pan).toHaveBeenCalled();
    expect(anchors()).toBe(before);
    expect(drawings.getSelectedDrawingId()).toBeNull();
  });

  it('a mouse’s drag from its border moves the shape, and not the chart', () => {
    const before = anchors();
    mouse('mousedown', ON_BORDER);
    mouse('mousemove', [ON_BORDER[0] + 40, ON_BORDER[1]], document);
    mouse('mouseup', [ON_BORDER[0] + 40, ON_BORDER[1]], document);
    expect(pan).not.toHaveBeenCalled();
    expect(anchors()).not.toBe(before);
  });

  it('a finger’s drag there moves the shape', () => {
    const before = anchors();
    touch('touchstart', INSIDE);
    touch('touchmove', [INSIDE[0] + 40, INSIDE[1]]);
    touch('touchend', [INSIDE[0] + 40, INSIDE[1]]);
    expect(pan).not.toHaveBeenCalled();
    expect(anchors()).not.toBe(before);
  });

  it('a right-click opens the shape’s menu from its border only', () => {
    mouse('contextmenu', INSIDE);
    expect(menus).toEqual([]);
    mouse('contextmenu', ON_BORDER);
    expect(menus).toEqual(['box']);
  });

  it('a double-click opens its settings from its border only', () => {
    mouse('dblclick', INSIDE);
    expect(opened).toEqual([]);
    mouse('dblclick', ON_BORDER);
    expect(opened).toEqual(['box']);
  });

  it('a double tap there opens its settings', () => {
    for (let i = 0; i < 2; i++) {
      touch('touchstart', INSIDE);
      touch('touchend', INSIDE);
    }
    expect(opened).toEqual(['box']);
  });

  it('a finger held there opens its menu', () => {
    touch('touchstart', INSIDE);
    vi.advanceTimersByTime(HELD_MS);
    expect(menus).toEqual(['box']);
  });
});

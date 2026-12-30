import { describe, it, expect, beforeEach } from 'vitest';
import type { AnchorPoint, DrawingPlugin, DrawingState, DrawingToolType, Point } from '@tradecanvas/commons';
import { DrawingManager } from '../DrawingManager.js';
import { RectangleTool } from '../tools/Rectangle.js';
import { RotatedRectangleTool } from '../tools/RotatedRectangle.js';
import { CircleTool } from '../tools/Circle.js';
import { EllipseTool } from '../tools/Ellipse.js';
import { PolylineTool } from '../tools/freehand.js';
import { DateRangeTool } from '../tools/DateRange.js';
import { PriceRangeTool } from '../tools/PriceRange.js';
import { DateAndPriceRangeTool } from '../tools/DateAndPriceRange.js';
import { TOUCH_REACH } from '../../interaction/pointerReach.js';
import { BarsPatternTool } from '../tools/forecast.js';
import { defaultStyle, drawing, textCtx, unitViewport } from './fixtures.js';

const vp = unitViewport;
const filled = { ...defaultStyle, fillColor: '#4c8dff' };

/** A filled box from x 55 to 155 and y 40 to 70; its inside at `INSIDE`, and `ON_BORDER` on its top border, off its handles. */
const box = (): DrawingState => drawing('rectangle', [{ time: 5, price: 30 }, { time: 15, price: 60 }], { id: 'box', style: filled });
const INSIDE: Point = { x: 105, y: 55 };
const ON_BORDER: Point = { x: 80, y: 40 };

let manager: DrawingManager;

beforeEach(() => {
  manager = new DrawingManager();
  manager.register(new RectangleTool());
  manager.setDrawings([box()]);
});

describe('a mouse’s press inside a filled shape', () => {
  it('is left to the chart: the box is neither selected nor moved, so the chart under it is dragged', () => {
    expect(manager.onPointerDown(INSIDE, vp)).toBe(false);
    expect(manager.getSelectedDrawingId()).toBeNull();
    expect(manager.isDragging()).toBe(false);
  });

  it('takes the box by its border, and drags it from there', () => {
    expect(manager.onPointerDown(ON_BORDER, vp)).toBe(true);
    expect(manager.getSelectedDrawingId()).toBe('box');
    expect(manager.isDragging()).toBe(true);
  });

  it('lets go of a selected box, as a press on the empty chart does', () => {
    manager.select('box');
    expect(manager.onPointerDown(INSIDE, vp)).toBe(false);
    expect(manager.getSelectedDrawingId()).toBeNull();
  });

  it('is a finger’s way to take it: a finger has no border to aim at', () => {
    expect(manager.onPointerDown(INSIDE, vp, TOUCH_REACH)).toBe(true);
    expect(manager.getSelectedDrawingId()).toBe('box');
    expect(manager.isDragging()).toBe(true);
  });

  it('has no drawing under the pointer: no cursor of its own, no glow', () => {
    expect(manager.hoverCursorAt(INSIDE, vp)).toBeNull();
    expect(manager.hoverCursorAt(ON_BORDER, vp)).toBe('pointer');
  });

  it('is on the chart for a right-click or a double-click, and on the box for a finger held there', () => {
    expect(manager.drawingAt(INSIDE, vp)).toBeNull();
    expect(manager.drawingAt(ON_BORDER, vp)).toBe('box');
    expect(manager.drawingAt(INSIDE, vp, TOUCH_REACH.line, true)).toBe('box');
  });

  it('with Ctrl/⌘ neither copies the box nor adds it to the selection', () => {
    expect(manager.beginCopyDrag(INSIDE, vp)).toBe(false);
    expect(manager.toggleSelectionAt(INSIDE, vp)).toBe(false);
    expect(manager.getSelectedDrawingIds()).toEqual([]);
    expect(manager.toggleSelectionAt(ON_BORDER, vp)).toBe(true);
    expect(manager.getSelectedDrawingIds()).toEqual(['box']);
  });

  it('still takes the box with the eraser: what glows under the eraser is what it removes', () => {
    manager.setEraser(true);
    expect(manager.hoverCursorAt(INSIDE, vp)).toBe('pointer');
    expect(manager.onPointerDown(INSIDE, vp)).toBe(true);
    expect(manager.getDrawings()).toEqual([]);
  });

  it('takes a box with no fill by its border alone, as before', () => {
    manager.setDrawings([drawing('rectangle', [{ time: 5, price: 30 }, { time: 15, price: 60 }], { id: 'box' })]);
    expect(manager.onPointerDown(INSIDE, vp)).toBe(false);
    // A finger's touch, with the mouse's reach so the border is out of it.
    expect(manager.onPointerDown(INSIDE, vp, { line: 8, handle: 8, kind: 'touch' })).toBe(false);
    expect(manager.onPointerDown(ON_BORDER, vp)).toBe(true);
  });
});

describe('a filled circle’s middle, where its handle is', () => {
  it('is the circle’s for a press, a menu and a copy alike', () => {
    const own = new DrawingManager();
    own.register(new CircleTool());
    own.setDrawings([drawing('circle', [{ time: 20, price: 50 }, { time: 23, price: 50 }], { id: 'circle', style: filled })]);
    const middle = { x: 205, y: 50 };
    expect(own.hoverCursorAt(middle, vp)).toBe('move');
    expect(own.drawingAt(middle, vp)).toBe('circle');
    expect(own.onPointerDown(middle, vp)).toBe(true);
    expect(own.getSelectedDrawingId()).toBe('circle');
  });
});

interface Shape {
  tool: DrawingPlugin;
  type: DrawingToolType;
  anchors: AnchorPoint[];
  /** A point in its fill, off its lines. */
  inside: Point;
}

const SHAPES: Shape[] = [
  { tool: new RectangleTool(), type: 'rectangle', anchors: [{ time: 5, price: 30 }, { time: 15, price: 60 }], inside: { x: 80, y: 55 } },
  { tool: new RotatedRectangleTool(), type: 'rotatedRectangle', anchors: [{ time: 10, price: 30 }, { time: 30, price: 50 }, { time: 20, price: 80 }], inside: { x: 203, y: 40 } },
  { tool: new CircleTool(), type: 'circle', anchors: [{ time: 20, price: 50 }, { time: 23, price: 50 }], inside: { x: 215, y: 55 } },
  { tool: new EllipseTool(), type: 'ellipse', anchors: [{ time: 10, price: 30 }, { time: 30, price: 70 }], inside: { x: 235, y: 55 } },
  { tool: new PolylineTool(), type: 'polyline', anchors: [{ time: 10, price: 20 }, { time: 30, price: 20 }, { time: 20, price: 80 }], inside: { x: 205, y: 60 } },
  { tool: new DateRangeTool(), type: 'dateRange', anchors: [{ time: 10, price: 50 }, { time: 30, price: 50 }], inside: { x: 150, y: 20 } },
  { tool: new PriceRangeTool(), type: 'priceRange', anchors: [{ time: 10, price: 30 }, { time: 30, price: 70 }], inside: { x: 150, y: 45 } },
  { tool: new DateAndPriceRangeTool(), type: 'dateAndPriceRange', anchors: [{ time: 10, price: 30 }, { time: 30, price: 70 }], inside: { x: 150, y: 40 } },
];

/** Where the shape ends to the right of `from`: the last pixel still in it. */
function rightEdge(tool: DrawingPlugin, state: DrawingState, from: Point): Point {
  let x = from.x;
  while (x < vp.chartRect.width && tool.hitTest({ x: x + 1, y: from.y }, state, vp, 0.01)) x++;
  return { x, y: from.y };
}

describe('the outline of a tool that fills an area', () => {
  it.each(SHAPES)('$type: its fill is not its outline, its edge is', ({ tool, type, anchors, inside }) => {
    const state = drawing(type, anchors, { style: filled });
    expect(tool.hitTest(inside, state, vp, 3)).toBe(true);
    expect(tool.hitTestOutline?.(inside, state, vp, 3)).toBe(false);
    const edge = rightEdge(tool, state, inside);
    expect(edge.x).toBeGreaterThan(inside.x + 3);
    expect(tool.hitTestOutline?.(edge, state, vp, 3)).toBe(true);
  });

  it('a range’s arrow across its middle is a line to take it by', () => {
    const dates = drawing('dateRange', [{ time: 10, price: 50 }, { time: 30, price: 50 }]);
    // The plot is 100 high: the arrow runs along y 50.
    expect(new DateRangeTool().hitTestOutline({ x: 200, y: 50 }, dates, vp, 3)).toBe(true);
    const prices = drawing('priceRange', [{ time: 10, price: 30 }, { time: 30, price: 70 }]);
    // Up the box's middle, x 205.
    expect(new PriceRangeTool().hitTestOutline({ x: 205, y: 50 }, prices, vp, 3)).toBe(true);
    const both = drawing('dateAndPriceRange', [{ time: 10, price: 30 }, { time: 30, price: 70 }]);
    expect(new DateAndPriceRangeTool().hitTestOutline({ x: 205, y: 40 }, both, vp, 3)).toBe(true);
    expect(new DateAndPriceRangeTool().hitTestOutline({ x: 150, y: 50 }, both, vp, 3)).toBe(true);
  });

  it('a date range’s tag is its own, where it was drawn', () => {
    const tool = new DateRangeTool();
    const dates = drawing('dateRange', [{ time: 10, price: 50 }, { time: 60, price: 50 }]);
    tool.render(textCtx().ctx, dates, vp, false);
    // The tag is centred over the arrow (y 50), above its reach.
    expect(tool.hitTestOutline({ x: 355, y: 38 }, dates, vp, 3)).toBe(true);
    expect(tool.hitTestOutline({ x: 130, y: 38 }, dates, vp, 3)).toBe(false);
  });

  it('a bars pattern is taken by its copy, not by the band over the bars it copies', () => {
    const tool = new BarsPatternTool();
    tool.setDataGetter(() => Array.from({ length: 100 }, (_, time) => ({ time, open: 50, high: 80, low: 20, close: 55, volume: 1 })));
    const pattern = drawing('barsPattern', [{ time: 10, price: 50 }, { time: 30, price: 50 }, { time: 50, price: 50 }]);
    expect(tool.hitTest({ x: 200, y: 50 }, pattern, vp, 3)).toBe(true);
    expect(tool.hitTestOutline({ x: 200, y: 50 }, pattern, vp, 3)).toBe(false);
    expect(tool.hitTestOutline({ x: 600, y: 50 }, pattern, vp, 3)).toBe(true);
  });

  it('with every one of them a mouse’s press inside goes on to the chart and a finger’s takes it', () => {
    for (const { tool, type, anchors, inside } of SHAPES) {
      const own = new DrawingManager();
      own.register(tool);
      own.setDrawings([drawing(type, anchors, { id: 'shape', style: filled })]);
      expect(own.onPointerDown(inside, vp), type).toBe(false);
      expect(own.onPointerDown(inside, vp, TOUCH_REACH), type).toBe(true);
    }
  });
});

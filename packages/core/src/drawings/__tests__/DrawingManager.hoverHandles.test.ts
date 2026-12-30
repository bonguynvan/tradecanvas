import { describe, it, expect, beforeEach } from 'vitest';
import type { AnchorPoint, DrawingPlugin } from '@tradecanvas/commons';
import { DrawingManager } from '../DrawingManager.js';
import { TrendLineTool } from '../tools/TrendLine.js';
import { RectangleTool } from '../tools/Rectangle.js';
import { registerBuiltInDrawingTools } from '../tools/index.js';
import { UndoRedoManager } from '../../features/UndoRedoManager.js';
import { TOUCH_REACH } from '../../interaction/pointerReach.js';
import { defaultStyle, drawing, recordingCtx, unitViewport } from './fixtures.js';

const vp = unitViewport;

let manager: DrawingManager;

beforeEach(() => {
  manager = new DrawingManager();
  manager.register(new TrendLineTool());
  manager.register(new RectangleTool());
  manager.setUndoRedoManager(new UndoRedoManager());
});

/** A flat trend line at price 50 (y 50), from bar 10 to bar 40 (x 105 → 405). */
const flatLine = (overrides: { locked?: boolean } = {}) =>
  manager.setDrawings([drawing('trendLine', [{ time: 10, price: 50 }, { time: 40, price: 50 }], { id: 'l1', ...overrides })]);

/** Where the hover layer drew a handle: the pixel each circle is centred in (a ring sits on a pixel's middle). */
function hoverHandles(): { x: number; y: number }[] {
  const { ctx, calls } = recordingCtx();
  manager.renderHover(ctx, vp);
  return calls.filter((c) => c.name === 'arc').map((c) => ({ x: Math.floor(Number(c.args[0])), y: Math.floor(Number(c.args[1])) }));
}

describe('the handles of the drawing under the pointer', () => {
  it('show before it is selected, so its ends can be seen and taken', () => {
    flatLine();
    expect(hoverHandles()).toEqual([]);
    manager.hoverCursorAt({ x: 250, y: 50 }, vp);
    expect(hoverHandles()).toEqual([{ x: 105, y: 50 }, { x: 405, y: 50 }]);
  });

  it('go when the pointer leaves it', () => {
    flatLine();
    manager.hoverCursorAt({ x: 250, y: 50 }, vp);
    manager.hoverCursorAt({ x: 250, y: 90 }, vp);
    expect(hoverHandles()).toEqual([]);
    manager.hoverCursorAt({ x: 250, y: 50 }, vp);
    manager.clearHover();
    expect(hoverHandles()).toEqual([]);
  });

  it('are not shown on a locked drawing, which cannot be reshaped', () => {
    flatLine({ locked: true });
    manager.hoverCursorAt({ x: 250, y: 50 }, vp);
    expect(hoverHandles()).toEqual([]);
  });

  it('are left to the drawings’ own layer once it is selected', () => {
    flatLine();
    manager.select('l1');
    manager.hoverCursorAt({ x: 250, y: 50 }, vp);
    expect(hoverHandles()).toEqual([]);
  });

  it('are not shown under the eraser, which takes the whole drawing', () => {
    flatLine();
    manager.setEraser(true);
    manager.hoverCursorAt({ x: 250, y: 50 }, vp);
    expect(hoverHandles()).toEqual([]);
  });

  it('a box shows all eight, its sides’ included', () => {
    manager.setDrawings([drawing('rectangle', [{ time: 5, price: 30 }, { time: 15, price: 60 }], { id: 'box' })]);
    manager.hoverCursorAt({ x: 105, y: 40 }, vp);
    expect(hoverHandles()).toHaveLength(8);
  });
});

describe('a handle of a drawing not yet selected', () => {
  it('has the cursor of a handle under the pointer, and is lifted', () => {
    flatLine();
    let frames = 0;
    manager.setRequestRender(() => frames++);
    expect(manager.hoverCursorAt({ x: 250, y: 50 }, vp)).toBe('pointer');
    expect(manager.hoverCursorAt({ x: 105, y: 50 }, vp)).toBe('move');
    // The lifted handle is drawn again.
    expect(frames).toBeGreaterThan(0);
  });

  it('is taken by the press that selects the drawing: one drag reshapes it', () => {
    flatLine();
    manager.hoverCursorAt({ x: 405, y: 50 }, vp);
    expect(manager.onPointerDown({ x: 405, y: 50 }, vp)).toBe(true);
    expect(manager.getSelectedDrawingId()).toBe('l1');
    manager.onPointerMove({ x: 405, y: 20 }, vp);
    manager.onPointerUp();
    const [line] = manager.getDrawings();
    expect(line.anchors[0]).toEqual({ time: 10, price: 50 });
    expect(line.anchors[1]).toEqual({ time: 40, price: 80 });
  });

  it('is one undo step, as reshaping a selected drawing is', () => {
    flatLine();
    manager.onPointerDown({ x: 405, y: 50 }, vp);
    manager.onPointerMove({ x: 405, y: 20 }, vp);
    manager.onPointerUp();
    manager.undo();
    expect(manager.getDrawings()[0].anchors[1]).toEqual({ time: 40, price: 50 });
  });

  it('is not moved by a click that wobbles: 1 px on, the end stays where it was, with nothing to undo', () => {
    const undo = new UndoRedoManager();
    manager.setUndoRedoManager(undo);
    flatLine();
    const before = JSON.stringify(manager.getDrawings()[0].anchors);
    // 6 px off the end, where the handle is still in reach.
    manager.onPointerDown({ x: 411, y: 50 }, vp);
    manager.onPointerMove({ x: 412, y: 51 }, vp);
    manager.onPointerUp();
    expect(manager.getSelectedDrawingId()).toBe('l1');
    expect(JSON.stringify(manager.getDrawings()[0].anchors)).toBe(before);
    expect(undo.canUndo()).toBe(false);
  });

  it('follows the pointer back over where it was pressed, once dragged', () => {
    flatLine();
    manager.onPointerDown({ x: 405, y: 50 }, vp);
    manager.onPointerMove({ x: 405, y: 20 }, vp);
    manager.onPointerMove({ x: 405, y: 49 }, vp);
    manager.onPointerUp();
    expect(Math.round(manager.getDrawings()[0].anchors[1].price)).toBe(51);
  });

  it('lying on the selected drawing is that one’s: the cursor promises what the press does', () => {
    manager.setDrawings([
      drawing('trendLine', [{ time: 10, price: 50 }, { time: 60, price: 50 }], { id: 'selected' }),
      drawing('trendLine', [{ time: 40, price: 50 }, { time: 50, price: 90 }], { id: 'over' }),
    ]);
    manager.select('selected');
    expect(manager.hoverCursorAt({ x: 405, y: 50 }, vp)).toBe('pointer');
    manager.onPointerDown({ x: 405, y: 50 }, vp);
    expect(manager.getSelectedDrawingId()).toBe('selected');
  });

  it('under a locked drawing is not to be had: the press goes to the locked one', () => {
    manager.setDrawings([
      drawing('trendLine', [{ time: 10, price: 50 }, { time: 40, price: 50 }], { id: 'under' }),
      drawing('trendLine', [{ time: 20, price: 50 }, { time: 60, price: 50 }], { id: 'locked', locked: true }),
    ]);
    expect(manager.hoverCursorAt({ x: 405, y: 50 }, vp)).toBeNull();
    expect(manager.onPointerDown({ x: 405, y: 50 }, vp)).toBe(false);
    expect(manager.getSelectedDrawingId()).toBe('locked');
  });

  it('under a finger moves the whole drawing: a finger sees no handle before it lands', () => {
    flatLine();
    expect(manager.onPointerDown({ x: 405, y: 50 }, vp, TOUCH_REACH)).toBe(true);
    manager.onPointerMove({ x: 405, y: 20 }, vp);
    manager.onPointerUp();
    const [line] = manager.getDrawings();
    expect(line.anchors[0].price).toBe(80);
    expect(line.anchors[1].price).toBe(80);
  });

  it('on a locked drawing is no handle: the press selects it and the chart is dragged', () => {
    flatLine({ locked: true });
    expect(manager.hoverCursorAt({ x: 405, y: 50 }, vp)).toBeNull();
    expect(manager.onPointerDown({ x: 405, y: 50 }, vp)).toBe(false);
    expect(manager.getSelectedDrawingId()).toBe('l1');
    expect(manager.isDragging()).toBe(false);
  });

  it('on another drawing of a selection is no handle: only the primary’s reshape it', () => {
    manager.setDrawings([
      drawing('trendLine', [{ time: 10, price: 50 }, { time: 40, price: 50 }], { id: 'l1' }),
      drawing('trendLine', [{ time: 10, price: 20 }, { time: 40, price: 20 }], { id: 'l2' }),
    ]);
    manager.select('l1');
    manager.addToSelection('l2');
    expect(manager.getSelectedDrawingId()).toBe('l1');
    // The end of l2 (y 80), which is selected but not the primary.
    expect(manager.hoverCursorAt({ x: 405, y: 80 }, vp)).toBe('pointer');
    manager.onPointerDown({ x: 405, y: 80 }, vp);
    manager.onPointerMove({ x: 405, y: 70 }, vp);
    manager.onPointerUp();
    const l2 = manager.getDrawings().find((d) => d.id === 'l2');
    // Moved whole, with the selection: both ends up by the same 10.
    expect(l2?.anchors.map((a) => Math.round(a.price))).toEqual([30, 30]);
  });

  it('a box’s side goes one way from the first press', () => {
    manager.setDrawings([drawing('rectangle', [{ time: 5, price: 30 }, { time: 15, price: 60 }], { id: 'box' })]);
    // The middle of its top side: x 105, y 40.
    expect(manager.hoverCursorAt({ x: 105, y: 40 }, vp)).toBe('ns-resize');
    manager.onPointerDown({ x: 105, y: 40 }, vp);
    manager.onPointerMove({ x: 140, y: 30 }, vp);
    manager.onPointerUp();
    const [moved] = manager.getDrawings();
    expect(moved.anchors.map((a) => a.time).sort((a, b) => a - b)).toEqual([5, 15]);
    expect(moved.anchors.map((a) => a.price).sort((a, b) => a - b)).toEqual([30, 70]);
  });

  it('of the drawing on top is the one taken where two drawings’ handles meet', () => {
    manager.setDrawings([
      drawing('trendLine', [{ time: 10, price: 50 }, { time: 40, price: 50 }], { id: 'under' }),
      drawing('trendLine', [{ time: 40, price: 50 }, { time: 60, price: 20 }], { id: 'over' }),
    ]);
    manager.onPointerDown({ x: 405, y: 50 }, vp);
    expect(manager.getSelectedDrawingId()).toBe('over');
  });
});

/** Every built-in tool, as the chart registers them. */
function builtInTools(): DrawingPlugin[] {
  const tools: DrawingPlugin[] = [];
  registerBuiltInDrawingTools({ register: (tool: DrawingPlugin) => tools.push(tool) } as unknown as DrawingManager);
  return tools;
}

/** Points for a tool that needs `count`, spread over the plot and off one line. */
function spreadAnchors(count: number): AnchorPoint[] {
  return Array.from({ length: count }, (_, i) => ({ time: 10 + i * 8, price: 30 + (i % 2) * 35 + i * 2 }));
}

/** The circles a pass drew, as text, sorted: handles are the only circles it adds. */
function circles(draw: (ctx: CanvasRenderingContext2D) => void): string[] {
  const { ctx, calls } = recordingCtx();
  draw(ctx);
  return calls
    .filter((c) => c.name === 'arc')
    .map((c) => `${Math.floor(Number(c.args[0]))},${Math.floor(Number(c.args[1]))}`)
    .sort();
}

/** A flat bar at each of the plot's hundred times, for the tools drawn from the chart's bars. */
const BARS = Array.from({ length: 100 }, (_, time) => ({ time, open: 50, high: 60, low: 40, close: 50, volume: 100 }));

/** `all` without one of each of `some`. */
function without(all: string[], some: string[]): string[] {
  const left = [...all];
  for (const one of some) {
    const at = left.indexOf(one);
    if (at >= 0) left.splice(at, 1);
  }
  return left;
}

describe('every tool', () => {
  it.each(builtInTools().map((tool) => [tool.descriptor.type, tool] as const))('%s with a point missing is passed over by the pointer', (type, tool) => {
    tool.setDataGetter?.(() => BARS);
    const own = new DrawingManager();
    own.register(tool);
    for (let count = 0; count < tool.descriptor.requiredAnchors; count++) {
      own.setDrawings([drawing(type, spreadAnchors(count), { id: 'short' })]);
      expect(() => own.hoverCursorAt({ x: 105, y: 70 }, vp)).not.toThrow();
      expect(() => own.onPointerDown({ x: 105, y: 70 }, vp)).not.toThrow();
      own.onPointerUp();
    }
  });

  it.each(builtInTools().map((tool) => [tool.descriptor.type, tool] as const))(
    '%s shows under the pointer the handles it shows selected, where they are',
    (type, tool) => {
      // A tool drawn from the chart's bars draws nothing, its handles neither, without them.
      tool.setDataGetter?.(() => BARS);
      const state = drawing(type, spreadAnchors(tool.descriptor.requiredAnchors), { style: { ...defaultStyle, fillColor: '#4c8dff' } });
      const plain = circles((ctx) => tool.render(ctx, state, vp, false));
      const selected = circles((ctx) => tool.render(ctx, state, vp, true));
      const hovered = circles((ctx) => tool.renderHandles?.(ctx, state, vp));
      expect(hovered).toEqual(without(selected, plain));
    },
  );
});

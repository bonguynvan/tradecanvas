import { describe, it, expect, beforeEach } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { DrawingManager } from '../DrawingManager.js';
import { TrendLineTool } from '../tools/TrendLine.js';
import { HorizontalLineTool } from '../tools/HorizontalLine.js';
import { RectangleTool } from '../tools/Rectangle.js';
import { drawing, unitViewport } from './fixtures.js';
import { UndoRedoManager } from '../../features/UndoRedoManager.js';
import { snapToBar } from '../magnetSnap.js';
import { cornerAcross } from '../drawingEditing.js';

/**
 * `unitViewport`: bar i is at x = i·10 + 5, price p at y = 100 − p. Every bar
 * opens at 40, reaches 60 and 20, and closes at 50.
 */
const bars: OHLCBar[] = Array.from({ length: 60 }, (_, i) => ({ time: i, open: 40, high: 60, low: 20, close: 50, volume: 1 }));
const x = (bar: number) => bar * 10 + 5;
const y = (price: number) => 100 - price;

let manager: DrawingManager;
let history: UndoRedoManager;

beforeEach(() => {
  manager = new DrawingManager();
  manager.register(new TrendLineTool());
  manager.register(new HorizontalLineTool());
  manager.setDataGetter(() => bars);
  history = new UndoRedoManager();
  manager.setUndoRedoManager(history);
});

const line = () => manager.getDrawings()[0];

describe('the magnet while editing', () => {
  it('puts a dragged handle on a bar’s price', () => {
    manager.setDrawings([drawing('trendLine', [{ time: 5, price: 30 }, { time: 20, price: 70 }], { id: 'a' })]);
    manager.setMagnetMode('strong');
    manager.select('a');
    manager.onPointerDown({ x: x(20), y: y(70) }, unitViewport);
    manager.onPointerMove({ x: x(30) + 2, y: y(58) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors[1]).toEqual({ time: 30, price: 60 });
  });

  it('puts a moved drawing’s nearest point on a bar’s price, the rest keeping their place to it', () => {
    manager.setDrawings([drawing('trendLine', [{ time: 5, price: 30 }, { time: 20, price: 70 }], { id: 'a' })]);
    manager.setMagnetMode('strong');
    // Press near the first point and drag 2 px down: it snaps to the low, 20.
    manager.onPointerDown({ x: x(6), y: y(32.7) }, unitViewport);
    manager.onPointerMove({ x: x(6), y: y(32.7) + 8 }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors[0].price).toBe(20);
    expect(line().anchors[1].price).toBeCloseTo(60);
  });

  it('reaches 50 px with the weak magnet', () => {
    expect(snapToBar(3, 50 + 45, 'magnet', bars, unitViewport).price).toBe(60);
    expect(snapToBar(3, 60 + 55, 'magnet', bars, unitViewport).price).toBe(115);
  });

  it('turns over while Ctrl or ⌘ is held: on when off, off when on', () => {
    manager.setActiveTool('horizontalLine');
    manager.setModifiers({ ctrl: true, shift: false });
    manager.onPointerDown({ x: x(4), y: y(58) }, unitViewport);
    expect(line().anchors[0].price).toBe(60);
    manager.setMagnetMode('strong');
    manager.setActiveTool('horizontalLine');
    manager.onPointerDown({ x: x(4), y: y(58) }, unitViewport);
    expect(manager.getDrawings()[1].anchors[0].price).toBeCloseTo(58);
  });
});

describe('Shift while drawing and reshaping', () => {
  it('keeps a new line flat, upright or at 45°', () => {
    manager.setModifiers({ ctrl: false, shift: true });
    manager.setActiveTool('trendLine');
    manager.onPointerDown({ x: x(5), y: y(30) }, unitViewport);
    manager.onPointerDown({ x: x(15), y: y(34) }, unitViewport);
    expect(line().anchors[1].price).toBe(line().anchors[0].price);
    manager.setActiveTool('trendLine');
    manager.onPointerDown({ x: x(5), y: y(30) }, unitViewport);
    manager.onPointerDown({ x: x(6), y: y(68) }, unitViewport);
    expect(manager.getDrawings()[1].anchors[1].time).toBe(5);
    manager.setActiveTool('trendLine');
    manager.onPointerDown({ x: x(5), y: y(30) }, unitViewport);
    manager.onPointerDown({ x: x(9), y: y(72) }, unitViewport);
    const diagonal = manager.getDrawings()[2].anchors;
    // 45° on screen: as many px up as across.
    expect((diagonal[1].time - diagonal[0].time) * 10).toBeCloseTo(diagonal[1].price - diagonal[0].price);
  });

  it('keeps a reshaped line flat against its other point', () => {
    manager.setDrawings([drawing('trendLine', [{ time: 5, price: 30 }, { time: 20, price: 70 }], { id: 'a' })]);
    manager.select('a');
    manager.setModifiers({ ctrl: false, shift: true });
    manager.onPointerDown({ x: x(20), y: y(70) }, unitViewport);
    manager.onPointerMove({ x: x(25), y: y(33) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors[1].price).toBe(30);
  });
});

describe('arrow keys on a selection', () => {
  beforeEach(() => {
    manager.setDrawings([
      drawing('horizontalLine', [{ time: 5, price: 30 }], { id: 'a' }),
      drawing('horizontalLine', [{ time: 5, price: 40 }], { id: 'locked', locked: true }),
    ]);
    manager.select('a');
  });

  it('moves it a bar across or a pixel up and down', () => {
    expect(manager.nudge(1, 0, unitViewport)).toBe(true);
    expect(manager.nudge(0, -1, unitViewport)).toBe(true);
    expect(line().anchors[0].time).toBe(6);
    expect(line().anchors[0].price).toBeCloseTo(31);
  });

  it('moves it up and down by the market’s price step where the chart gives one', () => {
    // A pixel is one in price here; the step is 5, so a press is one step.
    expect(manager.nudge(0, -1, unitViewport, () => 5)).toBe(true);
    expect(line().anchors[0].price).toBe(35);
    manager.nudge(0, 2, unitViewport, () => 5);
    expect(line().anchors[0].price).toBe(25);
  });

  it('moves it by the whole steps nearest a pixel where a step is too small to see', () => {
    // A pixel is one in price, a step a quarter: four steps a press, so the line is seen to move.
    manager.nudge(0, -1, unitViewport, () => 0.25);
    expect(line().anchors[0].price).toBe(31);
    // A third of a pixel a step: three steps, a hair under a pixel, and still on the grid.
    manager.nudge(0, 1, unitViewport, () => 0.3);
    expect(line().anchors[0].price).toBeCloseTo(30.1, 10);
  });

  it('adds the step without the binary tail of the sum, and leaves a price off the grid its own digits', () => {
    manager.setDrawings([drawing('horizontalLine', [{ time: 5, price: 0.1 }], { id: 'a' })]);
    manager.select('a');
    // A pixel is one in price: a step of 0.2 is five to a pixel, 0.1 + 1.
    manager.nudge(0, -1, unitViewport, () => 0.2);
    expect(line().anchors[0].price).toBe(1.1);
    manager.setDrawings([drawing('horizontalLine', [{ time: 5, price: 67.37868444040696 }], { id: 'b' })]);
    manager.select('b');
    manager.nudge(0, -1, unitViewport, () => 0.01);
    expect(Math.abs(manager.getDrawings()[0].anchors[0].price - 68.37868444040696)).toBeLessThan(1e-12);
  });

  it('moves it up the screen on a scale turned over, where up is a lower price', () => {
    manager.nudge(0, -1, { ...unitViewport, invertScale: true }, () => 5);
    expect(line().anchors[0].price).toBe(25);
    manager.nudge(0, 1, { ...unitViewport, invertScale: true }, () => 5);
    expect(line().anchors[0].price).toBe(30);
  });

  it('keeps a drawing’s shape on a log scale: its points move as far on screen as the first', () => {
    const log = { ...unitViewport, priceRange: { min: 1, max: 100 }, logScale: true };
    manager.setDrawings([drawing('trendLine', [{ time: 5, price: 10 }, { time: 20, price: 80 }], { id: 't' })]);
    manager.select('t');
    manager.nudge(0, -10, log, () => 1);
    const [a, b] = manager.getDrawings()[0].anchors;
    // The first point is on the grid, whole steps up; the second is as many times it as before.
    expect(a.price).toBeGreaterThan(10);
    expect(Number.isInteger(a.price)).toBe(true);
    expect(b.price / a.price).toBeCloseTo(8, 9);
  });

  it('moves a drawing on a pane of indicators by pixels, with a price step given', () => {
    manager.setPanes({ viewportOf: (id: string) => (id === 'rsi' ? unitViewport : null) } as never);
    manager.setDrawings([drawing('horizontalLine', [{ time: 5, price: 30 }], { id: 'p', paneId: 'rsi' })]);
    manager.select('p');
    manager.nudge(0, -1, unitViewport, () => 5);
    expect(manager.getDrawings()[0].anchors[0].price).toBeCloseTo(31);
  });

  it('moves it across as before with a price step given', () => {
    manager.nudge(2, 0, unitViewport, () => 5);
    expect(line().anchors[0]).toEqual({ time: 7, price: 30 });
  });

  it('keeps a run of presses as one undo step', () => {
    manager.nudge(1, 0, unitViewport);
    manager.nudge(1, 0, unitViewport);
    manager.nudge(1, 0, unitViewport);
    manager.undo();
    expect(line().anchors[0].time).toBe(5);
    expect(history.getState().canUndo).toBe(false);
  });

  it('leaves a locked drawing, and says so when nothing moved', () => {
    manager.select('locked');
    expect(manager.nudge(1, 0, unitViewport)).toBe(false);
    expect(manager.getDrawings()[1].anchors[0].time).toBe(5);
  });
});

describe('Ctrl- or ⌘-drag to copy', () => {
  beforeEach(() => {
    manager.setDrawings([drawing('horizontalLine', [{ time: 5, price: 30 }], { id: 'a' })]);
  });

  it('copies the drawing under the pointer and moves the copy, as one undo step', () => {
    expect(manager.beginCopyDrag({ x: x(5), y: y(30) }, unitViewport)).toBe(true);
    manager.onPointerMove({ x: x(5), y: y(30) - 20 }, unitViewport);
    manager.onPointerUp();
    const [original, copy] = manager.getDrawings();
    expect(original.anchors[0].price).toBe(30);
    expect(copy.anchors[0].price).toBe(50);
    expect(manager.getSelectedDrawingIds()).toEqual([copy.id]);
    manager.undo();
    expect(manager.getDrawings().map((d) => d.id)).toEqual(['a']);
  });

  it('only adds it to the selection, or takes it out, when the pointer does not travel', () => {
    expect(manager.beginCopyDrag({ x: x(5), y: y(30) }, unitViewport)).toBe(true);
    manager.onPointerUp();
    expect(manager.getDrawings()).toHaveLength(1);
    expect(manager.getSelectedDrawingIds()).toEqual(['a']);
  });

  it('takes nothing on empty chart, so a selection box can start there', () => {
    expect(manager.beginCopyDrag({ x: x(30), y: y(80) }, unitViewport)).toBe(false);
  });

  it('makes the copy a drawing of its own, out of the original’s group', () => {
    manager.setDrawings([{ ...drawing('horizontalLine', [{ time: 5, price: 30 }], { id: 'a' }), group: { id: 'g', name: 'G' } }]);
    manager.beginCopyDrag({ x: x(5), y: y(30) }, unitViewport);
    manager.onPointerMove({ x: x(5), y: y(30) - 20 }, unitViewport);
    manager.onPointerUp();
    expect(manager.getDrawings()[1].group).toBeUndefined();
  });

  it('copies only the tools this chart allows, as a paste does', () => {
    manager.setToolFilter((type) => type !== 'horizontalLine');
    manager.beginCopyDrag({ x: x(5), y: y(30) }, unitViewport);
    manager.onPointerMove({ x: x(5), y: y(30) - 20 }, unitViewport);
    manager.onPointerUp();
    expect(manager.getDrawings()).toHaveLength(1);
  });

  it('makes no copy when it is dragged back onto the original', () => {
    manager.beginCopyDrag({ x: x(5), y: y(30) }, unitViewport);
    manager.onPointerMove({ x: x(5), y: y(30) - 20 }, unitViewport);
    manager.onPointerMove({ x: x(5), y: y(30) }, unitViewport);
    manager.onPointerUp();
    expect(manager.getDrawings()).toHaveLength(1);
    expect(history.getState().canUndo).toBe(false);
  });

  it('drops the copy when a tool is picked mid-drag', () => {
    manager.beginCopyDrag({ x: x(5), y: y(30) }, unitViewport);
    manager.onPointerMove({ x: x(5), y: y(30) - 20 }, unitViewport);
    manager.setActiveTool('trendLine');
    manager.onPointerUp();
    expect(manager.getDrawings()).toHaveLength(1);
    expect(manager.getSelectedDrawingIds()).toEqual([]);
    // The tool picked still draws.
    manager.onPointerDown({ x: x(30), y: y(50) }, unitViewport);
    manager.onPointerDown({ x: x(40), y: y(50) }, unitViewport);
    expect(manager.getDrawings().map((d) => d.type)).toEqual(['horizontalLine', 'trendLine']);
  });

  it('reshapes the selected drawing from its handle instead, the magnet turned over', () => {
    manager.setDrawings([drawing('trendLine', [{ time: 5, price: 30 }, { time: 20, price: 70 }], { id: 't' })]);
    manager.setDataGetter(() => bars);
    manager.select('t');
    manager.setModifiers({ ctrl: true, shift: false });
    expect(manager.beginCopyDrag({ x: x(20), y: y(70) }, unitViewport)).toBe(true);
    manager.onPointerMove({ x: x(30) + 2, y: y(58) }, unitViewport);
    manager.onPointerUp();
    expect(manager.getDrawings()).toHaveLength(1);
    expect(line().anchors[1]).toEqual({ time: 30, price: 60 });
  });
});

describe('Shift on a box', () => {
  beforeEach(() => manager.register(new RectangleTool()));

  it('draws it square on screen, as wide as the pointer went the further way', () => {
    manager.setModifiers({ ctrl: false, shift: true });
    manager.setActiveTool('rectangle');
    manager.onPointerDown({ x: x(5), y: y(30) }, unitViewport);
    // 30 px across and 4 up: 30 px each way.
    manager.onPointerDown({ x: x(8), y: y(34) }, unitViewport);
    expect(line().anchors[1]).toEqual({ time: 8, price: 60 });
  });

  it('draws it square when the pointer went further up than across', () => {
    manager.setModifiers({ ctrl: false, shift: true });
    manager.setActiveTool('rectangle');
    manager.onPointerDown({ x: x(5), y: y(30) }, unitViewport);
    // 10 px across and 40 up: 40 px each way, four bars on.
    manager.onPointerDown({ x: x(6), y: y(70) }, unitViewport);
    expect(line().anchors[1]).toEqual({ time: 9, price: 70 });
  });

  const box = () => {
    manager.setDrawings([drawing('rectangle', [{ time: 5, price: 30 }, { time: 15, price: 60 }], { id: 'box' })]);
    manager.select('box');
  };

  it('keeps it square from the corner across while a corner is dragged', () => {
    box();
    manager.onPointerDown({ x: x(15), y: y(60) }, unitViewport);
    manager.setModifiers({ ctrl: false, shift: true });
    // From (5, 30): 50 px across and 60 up, so 60 each way.
    manager.onPointerMove({ x: x(10), y: y(90) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors).toEqual([{ time: 5, price: 30 }, { time: 11, price: 90 }]);
  });

  it('keeps it square from the corner across for a corner that is not one of its two points', () => {
    box();
    // The corner at the first point's time and the second's price; across from it, (15, 30).
    manager.onPointerDown({ x: x(5), y: y(60) }, unitViewport);
    manager.setModifiers({ ctrl: false, shift: true });
    manager.onPointerMove({ x: x(9), y: y(50) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors).toEqual([{ time: 9, price: 30 }, { time: 15, price: 90 }]);
  });

  it('knows the corner across from each corner as the box’s handles are numbered', () => {
    const state = drawing('rectangle', [{ time: 5, price: 30 }, { time: 15, price: 60 }], { id: 'box' });
    const tool = new RectangleTool();
    // A corner dragged onto the corner across leaves a box of no size.
    for (const handle of [0, 1, 2, 3]) {
      const across = cornerAcross(state.anchors, handle)!;
      const [a, b] = tool.moveHandle(state, handle, across).anchors;
      expect([handle, a]).toEqual([handle, b]);
    }
    expect(cornerAcross(state.anchors, 4)).toBeUndefined();
  });

  it('leaves a side free: it moves one side, and a square needs two', () => {
    box();
    // The middle of the side at the second point's price.
    manager.onPointerDown({ x: x(10), y: y(60) }, unitViewport);
    manager.setModifiers({ ctrl: false, shift: true });
    manager.onPointerMove({ x: x(12), y: y(72) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors).toEqual([{ time: 5, price: 30 }, { time: 15, price: 72 }]);
  });
});

describe('Shift while a drawing is moved', () => {
  beforeEach(() => {
    manager.setDrawings([drawing('trendLine', [{ time: 5, price: 30 }, { time: 20, price: 60 }], { id: 'a' })]);
    manager.select('a');
    // On the line, between its points.
    manager.onPointerDown({ x: x(10), y: y(40) }, unitViewport);
    manager.setModifiers({ ctrl: false, shift: true });
  });

  it('keeps it level when the pointer goes further across', () => {
    manager.onPointerMove({ x: x(14), y: y(43) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors).toEqual([{ time: 9, price: 30 }, { time: 24, price: 60 }]);
  });

  it('keeps it on its bars when the pointer goes further up or down', () => {
    manager.onPointerMove({ x: x(10) + 4, y: y(70) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors[0].time).toBe(5);
    expect(line().anchors[0].price).toBeCloseTo(60);
    expect(line().anchors[1].time).toBe(20);
    expect(line().anchors[1].price).toBeCloseTo(90);
  });

  it('keeps it level with the magnet on: the magnet would pull it off its prices', () => {
    manager.setMagnetMode('strong');
    manager.onPointerMove({ x: x(14), y: y(43) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors).toEqual([{ time: 9, price: 30 }, { time: 24, price: 60 }]);
  });

  it('lets it go either way for the first pixels, before the way is plain', () => {
    manager.onPointerMove({ x: x(10) + 6, y: y(40) - 7 }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors[0].time).toBe(6);
    expect(line().anchors[0].price).toBeCloseTo(37);
  });

  it('follows the pointer again once Shift is let go', () => {
    manager.onPointerMove({ x: x(14), y: y(43) }, unitViewport);
    manager.setModifiers({ ctrl: false, shift: false });
    manager.onPointerMove({ x: x(14), y: y(43) }, unitViewport);
    manager.onPointerUp();
    expect(line().anchors[0].time).toBe(9);
    expect(line().anchors[0].price).toBeCloseTo(33);
  });
});

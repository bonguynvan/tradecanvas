import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrawingPlugin, ViewportState } from '@tradecanvas/commons';
import { DrawingManager } from '../DrawingManager.js';
import { DateRangeTool } from '../tools/DateRange.js';
import { TextAnnotationTool } from '../tools/TextAnnotation.js';
import { TrendLineTool } from '../tools/TrendLine.js';
import { unitViewport } from './fixtures.js';

/** The unit viewport scrolled `bars` on: what was at bar 10 is that many bars further left. */
const scrolled = (bars: number): ViewportState => ({ ...unitViewport, offset: bars * 10 });

function context(): { ctx: CanvasRenderingContext2D; words: string[] } {
  const words: string[] = [];
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get: (t, key) => {
      if (key === 'fillText') return (text: string) => { words.push(text); };
      if (key === 'measureText') return (text: string) => ({ width: text.length * 6 });
      if (key === 'getTransform') return () => ({ a: 1, d: 1, e: 0, f: 0 });
      return key in t ? t[key as string] : () => undefined;
    },
    set: (t, key, value) => { t[key as string] = value; return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, words };
}

describe('drawings off the plot', () => {
  let manager: DrawingManager;
  const line = new TrendLineTool();
  const text = new TextAnnotationTool();
  const range = new DateRangeTool();
  beforeEach(() => {
    vi.restoreAllMocks();
    manager = new DrawingManager();
    for (const tool of [line, text, range]) manager.register(tool);
  });

  it('are not drawn, and are again once back on it', () => {
    const drawn = vi.spyOn(line, 'render');
    manager.addDrawing({ type: 'trendLine', anchors: [{ time: 10, price: 40 }, { time: 20, price: 60 }] });
    manager.render(context().ctx, unitViewport);
    expect(drawn).toHaveBeenCalledTimes(1);
    manager.render(context().ctx, scrolled(200));
    expect(drawn).toHaveBeenCalledTimes(1);
    manager.render(context().ctx, unitViewport);
    expect(drawn).toHaveBeenCalledTimes(2);
  });

  it('are drawn when they are carried on over it', () => {
    const drawn = vi.spyOn(line, 'render');
    manager.addDrawing({ type: 'trendLine', anchors: [{ time: 10, price: 50 }, { time: 20, price: 50 }], options: { extendRight: true } });
    manager.render(context().ctx, scrolled(200));
    expect(drawn).toHaveBeenCalledTimes(1);
  });

  it('are not found under the pointer where their words were last', () => {
    const id = manager.addDrawing({ type: 'text', anchors: [{ time: 10, price: 50 }], style: { text: 'Buy here' } });
    manager.render(context().ctx, unitViewport);
    expect(manager.drawingAt({ x: 115, y: 52 }, unitViewport)).toBe(typeof id === 'string' ? id : manager.getDrawings()[0].id);
    manager.render(context().ctx, scrolled(200));
    expect(manager.drawingAt({ x: 115, y: 52 }, scrolled(200))).toBeNull();
  });

  it('leave no label behind on it', () => {
    manager.addDrawing({ type: 'dateRange', anchors: [{ time: 10, price: 40 }, { time: 20, price: 60 }] });
    const near = context();
    manager.render(near.ctx, unitViewport);
    expect(near.words.join()).toContain('10 bars');
    const off = context();
    manager.render(off.ctx, scrolled(200));
    expect(off.words).toEqual([]);
  });

  it('are always drawn by a tool that does not say what it draws on', () => {
    const own: DrawingPlugin = { descriptor: { type: 'own' as never, name: 'Own', requiredAnchors: 1 }, render: vi.fn(), hitTest: () => true, hitTestAnchor: () => -1 };
    manager.register(own);
    manager.addDrawing({ type: 'own' as never, anchors: [{ time: 10, price: 50 }] });
    manager.render(context().ctx, scrolled(200));
    expect(own.render).toHaveBeenCalledTimes(1);
    expect(manager.drawingAt({ x: 500, y: 50 }, scrolled(200))).not.toBeNull();
  });
});

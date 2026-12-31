import { describe, it, expect, beforeEach } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { DrawingManager } from '../DrawingManager.js';
import { TrendLineTool } from '../tools/TrendLine.js';
import { UndoRedoManager } from '../../features/UndoRedoManager.js';
import { drawing, recordingCtx, unitViewport } from './fixtures.js';

const START = 1767225600;
const bars = (unit: 1 | 1000): OHLCBar[] =>
  Array.from({ length: 60 }, (_, i) => ({ time: (START + i * 60) * unit, open: 100, high: 102, low: 98, close: 101, volume: 1 }));
/** A line from bar 10 to bar 40, its times in `unit`. */
const line = (unit: 1 | 1000) => [{ time: (START + 600) * unit, price: 100 }, { time: (START + 2400) * unit, price: 101 }];

let manager: DrawingManager;
let series: OHLCBar[];
const times = () => manager.getDrawings()[0].anchors.map((a) => a.time);

beforeEach(() => {
  manager = new DrawingManager();
  manager.register(new TrendLineTool());
  manager.setUndoRedoManager(new UndoRedoManager());
  series = [];
  manager.setDataGetter(() => series);
});

describe('a drawing given in the other unit than the bars', () => {
  for (const [bar, given] of [[1, 1000], [1000, 1]] as const) {
    const own = line(bar).map((a) => a.time);
    const name = `bars in ${bar === 1 ? 'seconds' : 'milliseconds'}`;

    it(`${name}: added, set and moved, it is kept in the bars' unit`, () => {
      series = bars(bar);
      const id = manager.addDrawing({ type: 'trendLine', anchors: line(given) });
      expect(times()).toEqual(own);
      manager.setDrawings([drawing('trendLine', line(given), { id })]);
      expect(times()).toEqual(own);
      manager.updateDrawing(id, { anchors: line(given).map((a) => ({ ...a, price: 90 })) });
      expect(times()).toEqual(own);
    });

    it(`${name}: added before them, it goes on them once they are in`, () => {
      manager.addDrawing({ type: 'trendLine', anchors: line(given) });
      expect(times()).toEqual(line(given).map((a) => a.time));
      series = bars(bar);
      manager.render(recordingCtx().ctx, unitViewport);
      expect(times()).toEqual(own);
    });

    it(`${name}: it follows a series that changes unit, and so do undo and redo`, () => {
      series = bars(given);
      const id = manager.addDrawing({ type: 'trendLine', anchors: line(given) });
      manager.updateDrawing(id, { anchors: line(given).map((a) => ({ ...a, price: 90 })) });
      series = bars(bar);
      expect(times()).toEqual(own);
      manager.undo();
      expect(times()).toEqual(own);
      expect(manager.getDrawings()[0].anchors[0].price).toBe(100);
      manager.redo();
      expect(times()).toEqual(own);
    });
  }

  it('duplicates beside the original, and tells of one undo brought back, in the unit the bars have now', () => {
    series = bars(1000);
    const id = manager.addDrawing({ type: 'trendLine', anchors: line(1000) });
    series = bars(1);
    manager.duplicateDrawing(id);
    expect(manager.getDrawings()[1].anchors[0].time).toBe(line(1)[0].time + 180);

    series = bars(1000);
    manager.removeDrawing(id);
    series = bars(1);
    const told: number[] = [];
    manager.setEventCallback((event, data) => {
      if (event === 'drawingCreate') told.push((data as { drawing: { anchors: { time: number }[] } }).drawing.anchors[0].time);
    });
    manager.undo();
    expect(told).toEqual([line(1)[0].time]);
  });

  it('leaves old bar indices and the drawings already in the unit as they are', () => {
    series = bars(1000);
    manager.addDrawing({ type: 'trendLine', anchors: line(1000) });
    const before = manager.getDrawings()[0];
    manager.render(recordingCtx().ctx, unitViewport);
    expect(manager.getDrawings()[0]).toBe(before);
    manager.setDrawings([drawing('trendLine', [{ time: 10, price: 100 }, { time: 40, price: 101 }])]);
    expect(times()).toEqual(line(1000).map((a) => a.time));
  });
});

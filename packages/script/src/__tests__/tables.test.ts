import { describe, expect, it } from 'vitest';
import type { IndicatorDrawing, IndicatorLineFillDrawing, IndicatorTableDrawing, OHLCBar } from '@tradecanvas/commons';
import { defineScript, ScriptRun, type ScriptBar, type ScriptDrawings, type DrawingLimits } from '../index.js';
import { seededBars } from './bars.js';

const BARS = seededBars(120);

/** A script that draws by `bar`, given its list. */
const drawn = (onBar: (shapes: ScriptDrawings, bar: ScriptBar) => void, limits?: DrawingLimits) =>
  defineScript({
    id: 'drawn',
    name: 'Drawn',
    setup({ drawings }) {
      const shapes = drawings(limits);
      return (bar) => onBar(shapes, bar);
    },
  });

const runOf = (script: ReturnType<typeof drawn>, bars: OHLCBar[] = BARS) => {
  const run = new ScriptRun(script);
  run.load(bars);
  return run;
};

/** The drawings of a run fed bar by bar, with ticks between, as those of one loaded. */
function expectFedAsLoaded(make: () => ReturnType<typeof drawn>): IndicatorDrawing[] {
  const loaded = runOf(make()).output;
  const live = runOf(make(), BARS.slice(0, 60));
  for (let i = 60; i < BARS.length; i++) {
    live.tick({ ...BARS[i - 1], close: BARS[i - 1].low });
    live.tick(BARS[i - 1]);
    live.next(BARS[i]);
  }
  expect(live.output.errors).toEqual([]);
  expect(live.output.drawings).toEqual(loaded.drawings);
  return [...loaded.drawings];
}

const tableOf = (drawings: readonly IndicatorDrawing[]) => drawings.filter((d): d is IndicatorTableDrawing => d.kind === 'table').at(-1)!;

describe('a line a script draws through many points', () => {
  it('keeps its points as they were given, and the newest up to the limit', () => {
    const points = [{ bar: 0, value: 1 }, { bar: 1, value: 2 }];
    const run = runOf(drawn((shapes, bar) => {
      shapes.polyline({ points, color: '#f00', curved: true });
      points[0].value = bar.index;
    }, { maxPolylines: 3 }));
    const kept = run.output.drawings;
    expect(kept).toHaveLength(3);
    expect(kept[0]).toMatchObject({ kind: 'polyline', color: '#f00', curved: true, points: [{ bar: 0, value: 116 }, { bar: 1, value: 2 }] });
  });

  it('is put back on a tick', () => {
    expectFedAsLoaded(() => drawn((shapes, bar) => {
      const line = shapes.polyline({ points: [{ bar: bar.index, value: bar.close }, { bar: bar.index + 1, value: bar.open }] });
      if (bar.close > bar.open) line.remove();
      else line.set({ color: '#00f' });
    }));
  });

  it('stops the script at points that are none, or too many', () => {
    expect(runOf(drawn((shapes) => { shapes.polyline({ points: [{ bar: 1 } as never] }); })).output.errors[0].message).toMatch(/polyline needs points/);
    expect(runOf(drawn((shapes) => { shapes.polyline({} as never); })).output.errors[0].message).toMatch(/polyline needs points/);
    const many = Array.from({ length: 10_001 }, (_, i) => ({ bar: i, value: i }));
    expect(runOf(drawn((shapes) => { shapes.polyline({ points: many }); })).output.errors[0].message).toMatch(/10000 points/);
  });
});

describe('the space between two lines of a script', () => {
  const at = (bar: number, value: number) => ({ bar, value });

  it('is as the lines are now', () => {
    const drawings = runOf(drawn((shapes, bar) => {
      if (bar.index !== 100) return;
      const a = shapes.line({ from: at(0, 1), to: at(5, 1) });
      const b = shapes.line({ from: at(0, 2), to: at(5, 2) });
      shapes.fill(a, b, { color: '#0f08' });
      a.set({ to: at(9, 1) });
    })).output.drawings;
    const fill = drawings.find((d): d is IndicatorLineFillDrawing => d.kind === 'lineFill')!;
    expect(fill.color).toBe('#0f08');
    expect(fill.lines[0].to).toEqual(at(9, 1));
    expect(fill.lines[1]).toMatchObject({ kind: 'line', from: at(0, 2) });
  });

  it('goes with either line, and takes the place of one between the same two', () => {
    const drawings = runOf(drawn((shapes, bar) => {
      if (bar.index !== 100) return;
      const [a, b, c] = [1, 2, 3].map((v) => shapes.line({ from: at(0, v), to: at(5, v) }));
      shapes.fill(a, b, { color: '#one' });
      shapes.fill(b, a, { color: '#two' });
      shapes.fill(b, c, { color: '#gone' });
      c.remove();
    })).output.drawings;
    expect(drawings.filter((d) => d.kind === 'lineFill').map((d) => (d as IndicatorLineFillDrawing).color)).toEqual(['#two']);
  });

  it('goes with a line past the limit, and is put back on a tick', () => {
    const drawings = expectFedAsLoaded(() => drawn((shapes, bar) => {
      const a = shapes.line({ from: at(bar.index, bar.high), to: at(bar.index + 1, bar.high) });
      const b = shapes.line({ from: at(bar.index, bar.low), to: at(bar.index + 1, bar.low) });
      const fill = shapes.fill(a, b, { color: bar.close > bar.open ? '#up' : '#down' });
      if (bar.close > bar.open * 1.001) fill.remove();
      else fill.set({ color: '#set' });
    }, { maxLines: 8 }));
    expect(drawings.filter((d) => d.kind === 'line')).toHaveLength(8);
    expect(drawings.filter((d) => d.kind === 'lineFill').length).toBeLessThanOrEqual(4);
  });

  it('stops the script when it is given something else than two lines, or no colour', () => {
    const message = (onBar: (shapes: ScriptDrawings) => void) => runOf(drawn(onBar)).output.errors[0].message;
    expect(message((shapes) => { shapes.fill({} as never, {} as never, { color: '#f' }); })).toMatch(/two lines/);
    expect(message((shapes) => { const label = shapes.label({ at: at(0, 1), text: 'x' }); shapes.fill(label as never, label as never, { color: '#f' }); })).toMatch(/two lines/);
    expect(message((shapes) => { const a = shapes.line({ from: at(0, 1), to: at(1, 1) }); const b = shapes.line({ from: at(0, 2), to: at(1, 2) }); shapes.fill(a, b, {} as never); })).toMatch(/color/);
  });
});

describe('a table of a script', () => {
  it('is filled a cell at a time, a cell set again keeping what is not said', () => {
    const table = tableOf(runOf(drawn((shapes, bar) => {
      if (bar.index !== 100) return;
      const t = shapes.table({ position: 'top-right', columns: 2, rows: 1, background: '#000' });
      t.cell(0, 0, { text: 'Close', color: '#111' });
      t.cell(1, 0, { text: '5' });
      t.cell(0, 0, { text: 'Last' });
      t.set({ background: '#222' });
    })).output.drawings);
    expect(table).toMatchObject({ position: 'top-right', columns: 2, rows: 1, background: '#222' });
    expect(table.cells).toEqual([{ column: 0, row: 0, text: 'Last', color: '#111' }, { column: 1, row: 0, text: '5' }]);
  });

  it('loses cells, and itself', () => {
    const run = (end: (t: ReturnType<ScriptDrawings['table']>) => void) => runOf(drawn((shapes, bar) => {
      if (bar.index !== 100) return;
      const t = shapes.table({ position: 'top-right', columns: 2, rows: 2 });
      for (const [c, r] of [[0, 0], [1, 0], [0, 1], [1, 1]]) t.cell(c, r, { text: `${c}${r}` });
      end(t);
    })).output.drawings;
    expect(tableOf(run((t) => t.clear(0, 0, 1, 0))).cells.map((c) => c.text)).toEqual(['01', '11']);
    expect(tableOf(run((t) => t.clear(1, 1))).cells.map((c) => c.text)).toEqual(['00', '10', '01']);
    expect(tableOf(run((t) => t.clear())).cells).toEqual([]);
    expect(run((t) => { t.remove(); t.cell(0, 0, { text: 'x' }); t.clear(); t.set({ background: '#f' }); })).toEqual([]);
  });

  it('is put back on a tick: its cells, its look, itself', () => {
    const drawings = expectFedAsLoaded(() => defineScript({
      id: 'kept', name: 'Kept',
      setup({ drawings, state }) {
        const shapes = drawings();
        const kept = state.var<ReturnType<typeof shapes.table> | null>(null);
        return (bar) => {
          kept.value ??= shapes.table({ position: 'bottom-left', columns: 3, rows: 2 });
          kept.value.cell(0, 0, { text: String(bar.close) });
          if (bar.close > bar.open) kept.value.cell(1, 0, { text: 'up', color: `#${bar.index}` });
          else kept.value.clear(1, 0, 1, 0);
          if (bar.close === bar.low) kept.value.set({ background: '#low' });
          if (bar.index % 7 === 0) { kept.value.remove(); kept.value = null; }
        };
      },
    }));
    expect(drawings.filter((d) => d.kind === 'table').length).toBeLessThanOrEqual(1);
  });

  it('stops the script at a cell it does not have, at too many cells, at a place that is none', () => {
    const message = (onBar: (shapes: ScriptDrawings) => void) => runOf(drawn(onBar)).output.errors[0].message;
    const table = (shapes: ScriptDrawings, columns = 2, rows = 1) => shapes.table({ position: 'top-left', columns, rows });
    expect(message((shapes) => { table(shapes).cell(2, 0, {}); })).toBe('a table of 2 columns and 1 rows has no column 2, row 0');
    expect(message((shapes) => { table(shapes).cell(0, NaN, {}); })).toMatch(/no column 0, row NaN/);
    expect(message((shapes) => { table(shapes, 0); })).toMatch(/1 to 100/);
    expect(message((shapes) => { table(shapes, 2, 500); })).toMatch(/1 to 100/);
    expect(message((shapes) => { shapes.table({ position: 'left' as never, columns: 1, rows: 1 }); })).toMatch(/position/);
    expect(message((shapes) => { const t = table(shapes, 100, 100); for (let i = 0; i < 2001; i++) t.cell(i % 100, Math.floor(i / 100), {}); })).toMatch(/2000 cells/);
  });

  it('keeps the newest few when a script makes one a bar', () => {
    const run = runOf(drawn((shapes, bar) => { shapes.table({ position: 'top-left', columns: 1, rows: 1 }).cell(0, 0, { text: String(bar.index) }); }));
    const tables = run.output.drawings.filter((d) => d.kind === 'table');
    expect(tables.length).toBeLessThanOrEqual(50);
    expect(tableOf(run.output.drawings).cells[0].text).toBe('119');
  });

  it('is written out as it is at the time, whatever comes after', () => {
    const run = runOf(drawn((shapes, bar) => { if (bar.index === 0) shapes.table({ position: 'top-left', columns: 1, rows: 1 }).cell(0, 0, { text: 'a' }); }));
    const before = tableOf(run.output.drawings);
    run.next({ ...BARS[119], time: BARS[119].time + 60_000 });
    expect(before.cells).toEqual([{ column: 0, row: 0, text: 'a' }]);
  });
});

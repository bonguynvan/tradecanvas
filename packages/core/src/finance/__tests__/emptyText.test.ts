import { describe, it, expect } from 'vitest';
import type { FinanceChartKind, FinanceChartOptionsMap } from '@tradecanvas/commons';
import { FINANCE_CHART_KINDS, renderFinanceChart } from '../renderFinanceChart.js';
import { recorder } from './charts3dKit.js';

const SAYS = 'No trades yet';
type Kind = Exclude<FinanceChartKind, 'gauge'>;

/** Every chart with nothing to show, and with a little. */
const CHARTS: { [K in Kind]: { empty: FinanceChartOptionsMap[K][]; filled: FinanceChartOptionsMap[K] } } = {
  bar: { empty: [{ categories: [], series: [] }, { categories: ['Mon'], series: [{ name: 'Net', values: [NaN] }] }], filled: { categories: ['Mon'], series: [{ name: 'Net', values: [0] }] } },
  donut: { empty: [{ data: [] }, { data: [{ label: 'Cash', value: 0 }], centerLabel: 'Total', centerValue: '0' }], filled: { data: [{ label: 'Cash', value: 4 }] } },
  scatter: { empty: [{ series: [] }, { series: [{ name: 'A', points: [] }] }], filled: { series: [{ name: 'A', points: [{ x: 1, y: 2 }] }] } },
  histogram: { empty: [{ values: [] }], filled: { values: [1, 2, 2] } },
  calendar: { empty: [{ data: [] }, { data: [], from: '2026-03-01', to: '2026-03-31' }, { data: [{ date: '2026-03-02', value: NaN }] }], filled: { data: [{ date: '2026-03-02', value: 1 }] } },
  matrix: { empty: [{ rows: [], values: [] }, { rows: ['A', 'B'], values: [[NaN, NaN], [NaN, NaN]] }], filled: { rows: ['A'], values: [[1]] } },
  heatmap: { empty: [{ data: [] }], filled: { data: [{ id: 'a', label: 'AAA', value: 1 }] } },
  counterClock: { empty: [{ data: [] }], filled: { data: Array.from({ length: 40 }, (_, i) => ({ time: i * 86_400_000, open: 1 + i, high: 2 + i, low: i, close: 1 + i, volume: 5 + i })), period: 5 } },
  depth: { empty: [{ data: { bids: [], asks: [] } }], filled: { data: { bids: [{ price: 9, volume: 2 }], asks: [] } } },
  equityCurve: { empty: [{ data: [] }, { data: [{ time: 1, value: 2 }] }], filled: { data: [{ time: 0, value: 1 }, { time: 86_400_000, value: 2 }] } },
  waterfall: { empty: [{ data: [] }], filled: { data: [{ label: 'a', value: 1 }] } },
  sparkline: { empty: [{ data: [] }], filled: { data: [1, 2] } },
  payoff: { empty: [{ legs: [] }], filled: { legs: [{ type: 'call', side: 'long', strike: 100, premium: 5 }] } },
  curve: { empty: [{ series: [] }, { series: [{ name: 'A', points: [] }] }], filled: { series: [{ name: 'A', points: [{ x: 1, y: 2 }] }] } },
  boxPlot: { empty: [{ data: [] }, { data: [{ label: 'Mon', values: [] }] }], filled: { data: [{ label: 'Mon', values: [1, 2, 3] }] } },
  radar: { empty: [{ axes: [], series: [] }, { axes: [{ label: 'a' }, { label: 'b' }, { label: 'c' }], series: [{ name: 's', values: [] }] }], filled: { axes: [{ label: 'a' }, { label: 'b' }, { label: 'c' }], series: [{ name: 's', values: [1, 2, 3] }] } },
  sunburst: { empty: [{ data: [] }], filled: { data: [{ label: 'a', value: 1 }] } },
  stackedArea: { empty: [{ categories: [], series: [] }, { categories: [], series: [{ name: 'A', values: [] }] }], filled: { categories: ['a', 'b'], series: [{ name: 'A', values: [1, 2] }] } },
  surface: { empty: [{ x: [], y: [], values: [] }], filled: { x: [1, 2], y: [1, 2], values: [[1, 2], [3, 4]] } },
  bar3d: { empty: [{ categories: [], series: [] }], filled: { categories: ['a'], series: [{ name: 'A', values: [1] }] } },
};

const KINDS = Object.keys(CHARTS) as Kind[];
const SIZE = { width: 400, height: 240 };

function texts<K extends Kind>(kind: K, options: FinanceChartOptionsMap[K], size = SIZE): string[] {
  const { ctx, texts: written } = recorder();
  renderFinanceChart(ctx, kind, options, size);
  return written;
}

describe('a finance chart with nothing to show', () => {
  it('is every chart but the gauge, which has a dash of its own', () => {
    expect([...KINDS, 'gauge'].sort()).toEqual([...FINANCE_CHART_KINDS].sort());
  });

  it.each(KINDS)('%s says what it is told to, and nothing else', (kind) => {
    for (const empty of CHARTS[kind].empty) expect(texts(kind, { ...empty, emptyText: SAYS } as never)).toEqual([SAYS]);
  });

  it.each(KINDS)('%s says nothing where it has something to show', (kind) => {
    expect(texts(kind, { ...CHARTS[kind].filled, emptyText: SAYS } as never)).not.toContain(SAYS);
  });

  it.each(KINDS)('%s is drawn as it was when it is told nothing', (kind) => {
    for (const empty of CHARTS[kind].empty) {
      const without = recorder();
      renderFinanceChart(without.ctx, kind, empty as never, SIZE);
      const blank = recorder();
      renderFinanceChart(blank.ctx, kind, { ...empty, emptyText: '' } as never, SIZE);
      expect(blank.texts).toEqual(without.texts);
      expect(blank.shapes).toEqual(without.shapes);
    }
  });

  it('does not say it for data there is no room to draw', () => {
    const size = { width: 90, height: 24 };
    for (const kind of ['calendar', 'matrix', 'heatmap'] as const) expect(texts(kind, { ...CHARTS[kind].filled, emptyText: SAYS } as never, size), kind).not.toContain(SAYS);
  });

  it('draws a matrix whose rows are missing or are no rows, and says it is empty', () => {
    for (const loose of [{ rows: [] }, { rows: ['A'], values: [5] }, { rows: ['A'], values: [null] }]) {
      expect(() => texts('matrix', loose as never)).not.toThrow();
      expect(texts('matrix', { ...loose, emptyText: SAYS } as never)).toEqual([SAYS]);
    }
  });

  it('cuts what is too long, and leaves it out of a chart with no room for a line', () => {
    const [cut] = texts('sparkline', { data: [], emptyText: SAYS }, { width: 70, height: 20 });
    expect(cut.endsWith('…')).toBe(true);
    expect(SAYS.startsWith(cut.slice(0, -1))).toBe(true);
    expect(texts('sparkline', { data: [], emptyText: SAYS }, { width: 70, height: 8 })).toEqual([]);
  });
});

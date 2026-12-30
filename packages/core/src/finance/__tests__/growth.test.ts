import { describe, expect, it } from 'vitest';
import { DARK_THEME } from '@tradecanvas/commons';
import { computeBarLayout } from '../BarChartRenderer.js';
import { computeBoxPlotLayout } from '../BoxPlotRenderer.js';
import { computeCounterClockLayout } from '../CounterClockRenderer.js';
import { computeDonutLayout } from '../DonutRenderer.js';
import { computeHistogramLayout } from '../HistogramRenderer.js';
import { computeRadarLayout } from '../RadarRenderer.js';
import { computeScatterLayout } from '../ScatterRenderer.js';
import { computeSunburstLayout } from '../SunburstRenderer.js';
import { computeWaterfallLayout } from '../WaterfallRenderer.js';
import { growBars, growBoxes, growCounterClock, growDonut, growHistogram, growRadar, growScatter, growSunburst, growWaterfall } from '../growth.js';

const measure = (text: string) => text.length * 6;
const W = 400;
const H = 300;
const series = [{ name: 'A', values: [10, -4, 6] }, { name: 'B', values: [5, -2, 3] }];
const categories = ['x', 'y', 'z'];
const bars = (more: object) => computeBarLayout({ categories, series, ...more }, W, H, DARK_THEME, measure);
const ohlc = Array.from({ length: 60 }, (_, i) => ({ time: i * 86_400_000, open: 10, high: 12, low: 9, close: 10 + Math.sin(i / 5), volume: 100 + i }));

const LAYOUTS: [string, unknown, (share: number) => unknown][] = [
  ['bars', bars({}), (s) => growBars(bars({}), s)],
  ['stacked sideways bars', bars({ mode: 'stacked', orientation: 'horizontal' }), (s) => growBars(bars({ mode: 'stacked', orientation: 'horizontal' }), s)],
  ...(([
    [computeHistogramLayout({ values: [1, 2, 2, 3, 3, 3, 9] }, W, H, DARK_THEME, measure), growHistogram, 'histogram'],
    [computeWaterfallLayout({ data: [{ label: 'a', value: 5 }, { label: 'b', value: -9 }, { label: 'c', value: -4, type: 'total' }] }, W, H, measure), growWaterfall, 'waterfall'],
    [computeBoxPlotLayout({ data: [{ label: 'a', values: [1, 2, 3, 4, 5, 40] }] }, W, H, DARK_THEME, measure), growBoxes, 'box plot'],
    [computeDonutLayout({ data: [{ label: 'a', value: 1 }, { label: 'b', value: 3 }] }, W, H, DARK_THEME, measure), growDonut, 'donut'],
    [computeSunburstLayout({ data: [{ label: 'a', children: [{ label: 'b', value: 2 }, { label: 'c', value: 1 }] }] }, W, H, DARK_THEME, measure), growSunburst, 'sunburst'],
    [computeRadarLayout({ axes: [{ label: 'a' }, { label: 'b' }, { label: 'c' }], series }, W, H, DARK_THEME, measure), growRadar, 'radar'],
    [computeScatterLayout({ series: [{ name: 'A', points: [{ x: 1, y: 2 }, { x: 3, y: 4, size: 9 }] }] }, W, H, DARK_THEME, measure), growScatter, 'scatter'],
    [computeCounterClockLayout({ data: ohlc, period: 5 }, W, H, DARK_THEME, measure), growCounterClock, 'counter-clock'],
  ] as unknown) as [object, (layout: object, share: number) => object, string][]).map(
    ([layout, grow, name]): [string, unknown, (share: number) => unknown] => [name, layout, (s) => grow(layout, s)],
  ),
];

/** Every number of a layout, to compare one with another. */
const numbers = (value: unknown): number[] =>
  typeof value === 'number' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(numbers) : [];

describe('marks on their way in', () => {
  it.each(LAYOUTS)('%s: are where they go at the end, and elsewhere before it', (_name, layout, grow) => {
    const [want, got] = [numbers(layout), numbers(grow(1))];
    expect(want.length).toBeGreaterThan(0);
    expect(got.length).toBe(want.length);
    got.forEach((n, i) => expect(n).toBeCloseTo(want[i], 9));
    expect(numbers(grow(0.5))).not.toEqual(want);
  });

  it('bars stand on the zero line all the way, up and down', () => {
    const layout = bars({});
    for (const bar of growBars(layout, 0.5).bars) {
      const foot = bar.value >= 0 ? bar.y + bar.height : bar.y;
      expect(foot).toBeCloseTo(layout.zero, 9);
    }
  });

  it('a waterfall step grows from the total it starts at', () => {
    const layout = computeWaterfallLayout({ data: [{ label: 'a', value: 5 }, { label: 'b', value: -3 }] }, W, H, measure);
    const [up, down] = growWaterfall(layout, 0.5).bars;
    expect(up.y + up.height).toBeCloseTo(layout.bars[0].y + layout.bars[0].height, 9);
    expect(down.y).toBe(layout.bars[1].y);
    expect(down.height).toBeCloseTo(layout.bars[1].height / 2, 9);
  });

  it('a donut opens clockwise from the top, its slices side by side', () => {
    const layout = computeDonutLayout({ data: [{ label: 'a', value: 1 }, { label: 'b', value: 3 }] }, W, H, DARK_THEME, measure);
    const [a, b] = growDonut(layout, 0.5).slices;
    expect(a.start).toBe(layout.slices[0].start);
    expect(b.start).toBeCloseTo(a.end, 9);
    expect(b.end - a.start).toBeCloseTo(Math.PI, 9);
  });
});

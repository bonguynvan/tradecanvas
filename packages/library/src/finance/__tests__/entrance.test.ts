// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BaseFinanceChart, type ChartOpening } from '@tradecanvas/core';
import { Bar3DChart } from '../Bar3DChart.js';
import { BarChart } from '../BarChart.js';
import { BoxPlotChart } from '../BoxPlotChart.js';
import { CalendarChart } from '../CalendarChart.js';
import { CounterClockChart } from '../CounterClockChart.js';
import { CurveChart } from '../CurveChart.js';
import { DepthChart } from '../DepthChart.js';
import { DonutChart } from '../DonutChart.js';
import { EquityCurveChart } from '../EquityCurveChart.js';
import { GaugeChart } from '../GaugeChart.js';
import { HeatmapChart } from '../HeatmapChart.js';
import { HistogramChart } from '../HistogramChart.js';
import { MatrixChart } from '../MatrixChart.js';
import { PayoffChart } from '../PayoffChart.js';
import { PerformanceDashboard } from '../PerformanceDashboard.js';
import { RadarChart } from '../RadarChart.js';
import { ScatterChart } from '../ScatterChart.js';
import { SparklineChart } from '../SparklineChart.js';
import { StackedAreaChart } from '../StackedAreaChart.js';
import { SunburstChart } from '../SunburstChart.js';
import { SurfaceChart } from '../SurfaceChart.js';
import { WaterfallChart } from '../WaterfallChart.js';
import { fakeContext, installChartStubs, sizedHost } from '../../__tests__/chartTestEnv.js';

const DAY = 86_400_000;
const curve = [{ time: DAY, value: 100 }, { time: 2 * DAY, value: 120 }, { time: 3 * DAY, value: 90 }];
const ohlc = Array.from({ length: 60 }, (_, i) => ({ time: i * DAY, open: 10, high: 12, low: 9, close: 10 + Math.sin(i / 5), volume: 100 + i }));
const series = [{ name: 'A', values: [3, 1, 2] }];
const on = { entrance: true };

type Make = (host: HTMLElement, more?: object) => BaseFinanceChart;
const GROWS: [string, Make][] = [
  ['bar', (h, m) => new BarChart(h, { ...on, categories: ['a', 'b', 'c'], series, ...m })],
  ['histogram', (h, m) => new HistogramChart(h, { ...on, values: [1, 2, 2, 3], ...m })],
  ['waterfall', (h, m) => new WaterfallChart(h, { ...on, data: [{ label: 'a', value: 5 }, { label: 'b', value: -2 }], ...m })],
  ['box plot', (h, m) => new BoxPlotChart(h, { ...on, data: [{ label: 'a', values: [1, 2, 3, 9] }], ...m })],
  ['donut', (h, m) => new DonutChart(h, { ...on, data: [{ label: 'a', value: 1 }, { label: 'b', value: 3 }], ...m })],
  ['sunburst', (h, m) => new SunburstChart(h, { ...on, data: [{ label: 'a', value: 1 }, { label: 'b', value: 3 }], ...m })],
  ['radar', (h, m) => new RadarChart(h, { ...on, axes: [{ label: 'a' }, { label: 'b' }, { label: 'c' }], series, ...m })],
  ['scatter', (h, m) => new ScatterChart(h, { ...on, series: [{ name: 'A', points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }], ...m })],
  ['counter-clock', (h, m) => new CounterClockChart(h, { ...on, data: ohlc, period: 5, ...m })],
  ['gauge', (h, m) => new GaugeChart(h, { ...on, value: 62, ...m })],
];
const PLAYS: [string, 'clipPath' | 'opacity', Make][] = [
  ['equity curve', 'clipPath', (h, m) => new EquityCurveChart(h, { ...on, data: curve, ...m })],
  ['depth', 'clipPath', (h, m) => new DepthChart(h, { ...on, data: { bids: [{ price: 9, volume: 5 }], asks: [{ price: 10, volume: 4 }] }, ...m })],
  ['sparkline', 'clipPath', (h, m) => new SparklineChart(h, { ...on, data: [1, 3, 2], ...m })],
  ['payoff', 'clipPath', (h, m) => new PayoffChart(h, { ...on, legs: [{ type: 'call', side: 'long', strike: 100, premium: 4 }], ...m })],
  ['curve', 'clipPath', (h, m) => new CurveChart(h, { ...on, series: [{ name: 'A', points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }], ...m })],
  ['stacked area', 'clipPath', (h, m) => new StackedAreaChart(h, { ...on, categories: ['a', 'b', 'c'], series, ...m })],
  ['calendar', 'clipPath', (h, m) => new CalendarChart(h, { ...on, data: [{ date: '2026-03-02', value: 1 }], ...m })],
  ['heatmap', 'opacity', (h, m) => new HeatmapChart(h, { ...on, data: [{ id: 'a', label: 'A', value: 1 }], ...m })],
  ['matrix', 'opacity', (h, m) => new MatrixChart(h, { ...on, rows: ['a', 'b'], values: [[1, 0], [0, 1]], ...m })],
  ['surface', 'opacity', (h, m) => new SurfaceChart(h, { ...on, x: [1, 2], y: [1, 2], values: [[1, 2], [3, 4]], ...m })],
  ['bar 3D', 'opacity', (h, m) => new Bar3DChart(h, { ...on, categories: ['a', 'b', 'c'], series, ...m })],
];

let host: HTMLDivElement;
let drawn: string[];
let animate: ReturnType<typeof vi.fn>;
let cancel: ReturnType<typeof vi.fn>;
let report: (seen: boolean) => void;

/** Every frame as one line: what was asked of the context, in order, in the tests' own canvas. */
function recorder(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  return new Proxy(fakeContext(canvas), {
    get: (target, prop) => {
      const value = Reflect.get(target, prop) as unknown;
      if (typeof value !== 'function' || typeof prop !== 'string') return value;
      return (...args: unknown[]) => {
        if (prop === 'setTransform') drawn.push('');
        else if (['fillRect', 'arc', 'lineTo', 'moveTo', 'fillText', 'roundRect'].includes(prop)) drawn[drawn.length - 1] += `${prop}(${args.join()})`;
        return (value as (...a: unknown[]) => unknown)(...args);
      };
    },
  });
}

function watchForScreen(): void {
  vi.stubGlobal('IntersectionObserver', class {
    constructor(tell: (entries: { isIntersecting: boolean }[]) => void) {
      report = (isIntersecting) => tell([{ isIntersecting }]);
    }
    observe() {}
    disconnect() { report = () => {}; }
  });
}

const whole = (make: Make): string => {
  const chart = make(host, { entrance: false });
  vi.advanceTimersByTime(20);
  const frame = drawn[drawn.length - 1];
  chart.destroy();
  drawn = [];
  return frame;
};

beforeEach(() => {
  vi.useFakeTimers();
  // The fake timers leave this clock running.
  vi.spyOn(performance, 'now').mockImplementation(() => Date.now());
  installChartStubs();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  drawn = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return recorder(this) as never;
  });
  cancel = vi.fn();
  animate = vi.fn(() => ({ cancel, onfinish: null, startTime: null, effect: { setKeyframes: vi.fn() } }));
  HTMLCanvasElement.prototype.animate = animate as never;
  Object.defineProperty(document, 'timeline', { value: { currentTime: 0 }, configurable: true });
  host = sizedHost(400, 300);
});

afterEach(() => {
  host.remove();
  delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).animate;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a finance chart coming in', () => {
  it.each(GROWS)('%s: grows to the chart it is without the entrance, and stops', (_name, make) => {
    const end = whole(make);
    const chart = make(host);
    vi.advanceTimersByTime(20);
    const first = drawn[drawn.length - 1];
    vi.advanceTimersByTime(150);
    const middle = drawn[drawn.length - 1];
    expect(first).not.toBe(end);
    expect(middle).not.toBe(first);
    expect(middle).not.toBe(end);
    vi.advanceTimersByTime(600);
    expect(drawn[drawn.length - 1]).toBe(end);
    const frames = drawn.length;
    vi.advanceTimersByTime(500);
    expect(drawn.length).toBe(frames);
    expect(animate).not.toHaveBeenCalled();
    chart.destroy();
  });

  it.each(PLAYS)('%s: is drawn whole, and the browser plays %s over it once', (_name, property, make) => {
    const end = whole(make);
    const chart = make(host);
    vi.advanceTimersByTime(1000);
    expect(drawn).toEqual([end]);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(Object.keys((animate.mock.calls[0] as [Keyframe[]])[0][0])).toEqual([property]);
    chart.destroy();
    expect(cancel).toHaveBeenCalled();
  });

  it('does nothing unless it is asked for', () => {
    for (const [, make] of GROWS) make(host, { entrance: undefined }).destroy();
    for (const [, , make] of PLAYS) make(host, { entrance: undefined }).destroy();
    const chart = new BarChart(host, { categories: ['a'], series: [{ name: 'A', values: [1] }] });
    vi.advanceTimersByTime(500);
    expect(drawn.length).toBe(1);
    expect(animate).not.toHaveBeenCalled();
    chart.destroy();
  });

  it('is there at once for a reader who asked for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const chart = GROWS[0][1](host);
    vi.advanceTimersByTime(500);
    expect(drawn.length).toBe(1);
    chart.destroy();
  });

  it('waits for data, and does not play again on new data', () => {
    const chart = new BarChart(host, { ...on, categories: [], series: [] });
    vi.advanceTimersByTime(700);
    expect(drawn.length).toBe(1);
    chart.setOptions({ categories: ['a', 'b'], series: [{ name: 'A', values: [1, 2] }] });
    vi.advanceTimersByTime(700);
    const frames = drawn.length;
    expect(frames).toBeGreaterThan(10);
    chart.setOptions({ series: [{ name: 'A', values: [2, 1] }] });
    vi.advanceTimersByTime(700);
    expect(drawn.length).toBe(frames + 1);
    chart.destroy();
  });

  it('waits until it is on screen, and then ends wherever the page is scrolled', () => {
    watchForScreen();
    const end = whole(GROWS[0][1]);
    const chart = GROWS[0][1](host);
    vi.advanceTimersByTime(100);
    expect(drawn).toEqual([]);
    report(false);
    vi.advanceTimersByTime(700);
    expect(drawn).toEqual([]);
    report(true);
    vi.advanceTimersByTime(20);
    expect(drawn.length).toBe(2);
    expect(drawn[drawn.length - 1]).not.toBe(end);
    report(false);
    vi.advanceTimersByTime(700);
    expect(drawn[drawn.length - 1]).toBe(end);
    chart.destroy();
  });

  it('writes a waterfall’s values, and joins its steps, once they are there', () => {
    const chart = new WaterfallChart(host, { ...on, data: [{ label: 'a', value: 5 }, { label: 'b', value: -2 }] });
    const lines = () => drawn[drawn.length - 1].split('lineTo(').length;
    vi.advanceTimersByTime(100);
    const before = lines();
    expect(drawn[drawn.length - 1]).not.toContain('fillText(+5');
    vi.advanceTimersByTime(700);
    expect(drawn[drawn.length - 1]).toContain('fillText(+5');
    expect(lines()).toBe(before + 1);
    chart.destroy();
  });

  it.each<[string, (host: HTMLElement) => BaseFinanceChart & { setOptions(o: object): void }, object]>([
    ['curve', (h) => new CurveChart(h, { ...on, series: [{ name: 'A', points: [] }] }), { series: [{ name: 'A', points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }] }],
    ['stacked area', (h) => new StackedAreaChart(h, { ...on, categories: [], series: [{ name: 'A', values: [] }] }), { categories: ['a', 'b', 'c'], series }],
    ['radar', (h) => new RadarChart(h, { ...on, axes: [{ label: 'a' }, { label: 'b' }, { label: 'c' }], series: [{ name: 'A', values: [] }] }), { series }],
    ['payoff', (h) => new PayoffChart(h, { ...on, legs: [] }), { legs: [{ type: 'call', side: 'long', strike: 100, premium: 4 }] }],
    ['calendar', (h) => new CalendarChart(h, { ...on, from: '2026-03-01', to: '2026-03-31', data: [] }), { data: [{ date: '2026-03-02', value: 1 }] }],
    ['calendar of days with no values', (h) => new CalendarChart(h, { ...on, from: '2026-03-01', to: '2026-03-31', data: [{ date: '2026-03-02', value: NaN }] }), { data: [{ date: '2026-03-02', value: 1 }] }],
  ])('%s: an empty one waits for its data to come in', (_name, make, filled) => {
    const chart = make(host);
    vi.advanceTimersByTime(700);
    expect(chart.isEntranceWaiting()).toBe(true);
    expect(drawn.length).toBe(1);
    expect(animate).not.toHaveBeenCalled();
    chart.setOptions(filled);
    vi.advanceTimersByTime(20);
    expect(chart.isEntranceWaiting()).toBe(false);
    chart.destroy();
  });

  it('is whole on a page printed before it came in, and then stays', () => {
    watchForScreen();
    const end = whole(GROWS[0][1]);
    const chart = GROWS[0][1](host);
    report(false);
    vi.advanceTimersByTime(100);
    window.dispatchEvent(new Event('beforeprint'));
    expect(drawn).toEqual([end]);
    report(true);
    vi.advanceTimersByTime(700);
    expect(drawn).toEqual([end]);
    chart.destroy();
  });

  it('is whole in a picture taken on its way, a chart of one’s own too', () => {
    const shares: number[] = [];
    class Own extends BaseFinanceChart {
      constructor(el: HTMLElement) {
        super(el, 'dark', undefined, true);
        this.requestRender();
      }
      protected renderChart(): void {
        shares.push(this.grown());
      }
      protected opening(): ChartOpening {
        return { kind: 'grow' };
      }
    }
    const chart = new Own(host);
    vi.advanceTimersByTime(150);
    expect(shares[shares.length - 1]).toBeLessThan(1);
    chart.toCanvas();
    expect(shares[shares.length - 1]).toBe(1);
    chart.destroy();
  });

  it('a gauge given a value on its way ends on it', () => {
    const chart = new GaugeChart(host, { ...on, value: 20 });
    vi.advanceTimersByTime(200);
    chart.setValue(80);
    vi.advanceTimersByTime(1500);
    expect(drawn[drawn.length - 1]).toContain('fillText(80');
    chart.destroy();
  });

  it('draws nothing more once destroyed on its way', () => {
    const chart = GROWS[0][1](host);
    vi.advanceTimersByTime(100);
    chart.destroy();
    const frames = drawn.length;
    vi.advanceTimersByTime(700);
    expect(drawn.length).toBe(frames);
  });

  it('brings a dashboard’s charts in when it is made, and not for a new result', () => {
    const result = { equityCurve: curve.map((p) => ({ time: p.time, equity: p.value })), trades: [], metrics: new Proxy({}, { get: () => 0 }) } as never;
    // jsdom has no layout, and the panels are the dashboard's own.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
    const dashboard = new PerformanceDashboard(host, { result, entrance: true });
    vi.advanceTimersByTime(20);
    expect(animate).toHaveBeenCalledTimes(3);
    dashboard.update(result);
    vi.advanceTimersByTime(700);
    expect(animate).toHaveBeenCalledTimes(3);
    dashboard.destroy();
  });

  it('brings in the charts of a dashboard given a theme before they were seen', () => {
    watchForScreen();
    const result = { equityCurve: curve.map((p) => ({ time: p.time, equity: p.value })), trades: [], metrics: new Proxy({}, { get: () => 0 }) } as never;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
    const dashboard = new PerformanceDashboard(host, { result, entrance: true });
    dashboard.setTheme('light');
    // The last chart made is the one the test's observer reports for.
    report(true);
    vi.advanceTimersByTime(20);
    expect(animate).toHaveBeenCalledTimes(1);
    dashboard.destroy();
  });
});

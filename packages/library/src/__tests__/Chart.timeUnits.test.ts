// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const START = 1767225600;
const at = (bar: number, unit: 1 | 1000) => (START + bar * 60) * unit;
const bars = (unit: 1 | 1000): OHLCBar[] =>
  Array.from({ length: 200 }, (_, i) => ({ time: at(i, unit), open: 100, high: 102, low: 98, close: 101, volume: 1 }));

let host: HTMLDivElement;
let chart: Chart;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, {});
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
});

for (const [bar, given] of [[1, 1000], [1000, 1]] as const) {
  describe(`bars in ${bar === 1 ? 'seconds' : 'milliseconds'}, times given in ${given === 1 ? 'seconds' : 'milliseconds'}`, () => {
    it('goes to a time and shows a range as with the bars\' own', () => {
      chart.setData(bars(bar));
      expect(chart.goToTime(at(120, given))).toBe(120);
      chart.setVisibleRange(at(50, bar), at(90, bar));
      const own = chart.getVisibleTimeRange();
      chart.setVisibleRange(at(0, bar), at(20, bar));
      chart.setVisibleRange(at(50, given), at(90, given));
      expect(chart.getVisibleTimeRange()).toEqual(own);
    });

    it('scrolls to a time and takes a replay to one', () => {
      chart.setData(bars(bar));
      chart.scrollTo(at(30, bar));
      const own = chart.getVisibleTimeRange();
      chart.scrollTo(at(90, bar));
      chart.scrollTo(at(30, given));
      expect(chart.getVisibleTimeRange()).toEqual(own);
      chart.replayStart({ startIndex: 20, paused: true });
      chart.replaySeekToTime(at(50, bar));
      const shown = chart.getData().length;
      chart.replaySeekToTime(at(80, bar));
      chart.replaySeekToTime(at(50, given));
      expect(chart.getData().length).toBe(shown);
    });

    it('keeps a drawing in the bars\' unit, given before them too', () => {
      chart.addDrawing({ type: 'trendLine', anchors: [{ time: at(20, given), price: 100 }, { time: at(60, given), price: 101 }] });
      chart.setData(bars(bar));
      expect(chart.getDrawings()[0].anchors.map((a) => a.time)).toEqual([at(20, bar), at(60, bar)]);
    });
  });
}

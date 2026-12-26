// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs } from './chartTestEnv.js';

const bars: OHLCBar[] = Array.from({ length: 5 }, (_, i) => ({ time: 1_700_000_000_000 + i * 60_000, open: 100 + i, high: 103 + i, low: 98 + i, close: 101 + i, volume: 10 }));
/** As a feed's JSON gives them: the prices as text. */
const asText = (b: OHLCBar): OHLCBar => ({ ...b, open: String(b.open), high: String(b.high), low: String(b.low), close: String(b.close) }) as unknown as OHLCBar;

let host: HTMLDivElement;
let warned: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  installChartStubs();
  host = document.createElement('div');
  document.body.appendChild(host);
  warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// An empty chart said nothing: the bars had been left out without a word.
describe('Chart.setData — bars it cannot take', () => {
  it('says how many it left out, and what a bar needs', () => {
    const chart = new Chart(host, {});
    chart.setData([bars[0], ...bars.slice(1).map(asText)]);

    expect(chart.getData()).toHaveLength(1);
    expect(warned).toHaveBeenCalledTimes(1);
    const said = String(warned.mock.calls[0][0]);
    expect(said).toContain('4 of 5 bars');
    expect(said).toMatch(/numbers/);
    chart.destroy();
  });

  it('says nothing of bars it took, nor of none given', () => {
    const chart = new Chart(host, {});
    chart.setData(bars);
    chart.setData([]);

    expect(warned).not.toHaveBeenCalled();
    chart.destroy();
  });
});

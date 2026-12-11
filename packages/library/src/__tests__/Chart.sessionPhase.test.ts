// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MockAdapter } from '@tradecanvas/core';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

let host: HTMLDivElement;
let chart: Chart;

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  chart = new Chart(host, { chartType: 'candlestick' });
});

afterEach(() => {
  chart.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Chart: the session phase the host gives', () => {
  it('is none until given, then as given, and told once each time it changes', () => {
    const told: unknown[] = [];
    chart.on('sessionPhaseChange', (e) => told.push(e.payload.phase));
    expect(chart.getSessionPhase()).toBeNull();
    chart.setSessionPhase('halted');
    chart.setSessionPhase({ phase: 'halted' });
    chart.setSessionPhase({ phase: 'halted', reason: 'Volatility pause', until: 1_700_000_000_000 });
    chart.setSessionPhase(null);
    expect(told).toEqual([
      { phase: 'halted' },
      { phase: 'halted', reason: 'Volatility pause', until: 1_700_000_000_000 },
      null,
    ]);
    expect(chart.getSessionPhase()).toBeNull();
  });

  it('gives a copy, and reads a phase it does not know as none', () => {
    chart.setSessionPhase({ phase: 'premarket', reason: 'Early' });
    const got = chart.getSessionPhase()!;
    got.reason = 'changed';
    expect(chart.getSessionPhase()).toEqual({ phase: 'premarket', reason: 'Early' });
    chart.setSessionPhase('lunch' as never);
    expect(chart.getSessionPhase()).toBeNull();
  });

  it('goes with its symbol: another symbol’s phase is not known', async () => {
    await chart.connect({ adapter: new MockAdapter({ historySize: 50 }), symbol: 'AAA', timeframe: '1m' });
    chart.setSessionPhase('halted');
    const told: unknown[] = [];
    chart.on('sessionPhaseChange', (e) => told.push(e.payload.phase));
    // What follows the symbol's change reads no phase: it was taken back first.
    chart.on('symbolChange', () => told.push(['symbolChange', chart.getSessionPhase()]));
    await chart.switchStream('BBB', '1m');
    expect(chart.getSessionPhase()).toBeNull();
    expect(told).toEqual([null, ['symbolChange', null]]);
  });

  it('goes with a symbol set by hand: the next one starts with none, and the unnamed bars keep theirs', () => {
    const bar = { time: 1, open: 1, high: 2, low: 0.5, close: 1.5, volume: 1 };
    chart.setData([bar]);
    chart.setSessionPhase('halted');
    chart.setSymbol('AAA');
    expect(chart.getSessionPhase()).toEqual({ phase: 'halted' });
    chart.setData([{ ...bar, close: 5 }]);
    chart.setSymbol('BBB');
    expect(chart.getSessionPhase()).toBeNull();
  });
});

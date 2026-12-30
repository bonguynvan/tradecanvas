// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

const bars: OHLCBar[] = Array.from({ length: 60 }, (_, i) => ({
  time: Date.UTC(2026, 0, 5) + i * 3_600_000, open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i, volume: 10,
}));

let host: HTMLDivElement;
let chart: Chart;
let frames: Map<number, FrameRequestCallback>;
let played: number;

const runFrames = (): void => {
  for (let i = 0; i < 4; i++) {
    const due = [...frames.values()];
    frames.clear();
    for (const cb of due) cb(0);
  }
};

beforeEach(() => {
  installChartStubs();
  frames = new Map();
  let ids = 0;
  played = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.set(++ids, cb); return ids; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  // jsdom has no page timeline, and animates nothing.
  Object.defineProperty(document, 'timeline', { configurable: true, value: { currentTime: 0 } });
  HTMLCanvasElement.prototype.animate = () => {
    played++;
    return { startTime: 0, cancel: () => {}, onfinish: null, effect: null } as unknown as Animation;
  };
  host = sizedHost();
});

afterEach(() => {
  chart.destroy();
  host.remove();
  delete (HTMLCanvasElement.prototype as { animate?: unknown }).animate;
  delete (document as { timeline?: unknown }).timeline;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Chart: entrance', () => {
  it('brings the first bars in once, and no later series', () => {
    chart = new Chart(host, { entrance: true });
    runFrames();
    expect(played).toBe(0);
    chart.setData(bars);
    runFrames();
    expect(played).toBe(1);
    chart.setData(bars.slice(10));
    chart.updateLastBar({ ...bars[59], close: 150 });
    runFrames();
    expect(played).toBe(1);
  });

  it('waits to be seen when it is made off screen, with its bars at once', () => {
    let report: (seen: boolean) => void = () => {};
    vi.stubGlobal('IntersectionObserver', class {
      constructor(tell: (entries: { isIntersecting: boolean }[]) => void) { report = (isIntersecting) => tell([{ isIntersecting }]); }
      observe() {}
      disconnect() {}
    });
    chart = new Chart(host, { entrance: true });
    chart.setData(bars);
    // The browser draws a first frame before it says what is on screen.
    runFrames();
    report(false);
    runFrames();
    expect(played).toBe(0);
    report(true);
    runFrames();
    expect(played).toBe(1);
  });

  it('is off by default', () => {
    chart = new Chart(host, {});
    chart.setData(bars);
    runFrames();
    expect(played).toBe(0);
  });
});

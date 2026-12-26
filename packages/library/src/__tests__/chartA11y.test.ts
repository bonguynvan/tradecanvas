// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ChartA11y, DEFAULT_A11Y_LABELS, type ChartA11ySource } from '../chartA11y.js';

type Bar = { time: number; open: number; high: number; low: number; close: number; volume?: number };

let container: HTMLDivElement;
let bars: Bar[];
let a11y: ChartA11y;

const source = (): ChartA11ySource => ({
  symbol: () => 'AAA',
  timeframe: () => '1h',
  chartType: () => 'candlestick',
  bars: () => bars,
  visibleRange: () => ({ from: 0, to: bars.length - 1 }),
  formatPrice: String,
  formatTime: String,
  showBar: () => {},
});

const bar = (close: number): Bar => ({ time: 1, open: 1, high: 2, low: 1, close, volume: 5 });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  container = document.createElement('div');
  document.body.appendChild(container);
  bars = [];
});

afterEach(() => {
  a11y.destroy();
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('ChartA11y, the summary as a stream ticks', () => {
  it('tells the first bars at once, where it said there was no data', () => {
    a11y = new ChartA11y(container, source());
    expect(container.getAttribute('aria-label')).toBe(DEFAULT_A11Y_LABELS.empty);
    bars = [bar(2)];
    a11y.refresh();
    expect(container.getAttribute('aria-label')).not.toBe(DEFAULT_A11Y_LABELS.empty);
  });

  it('reads nothing from the page at a tick: it read the label back at each one', () => {
    bars = [bar(2)];
    a11y = new ChartA11y(container, source());
    const read = vi.spyOn(container, 'getAttribute');
    const written = vi.spyOn(container, 'setAttribute');
    for (let i = 0; i < 200; i++) {
      bars = [bar(2 + i)];
      a11y.refresh();
    }
    expect(read).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
    // The price it ends on is told once the second is up.
    vi.advanceTimersByTime(1_500);
    expect(written).toHaveBeenCalledTimes(1);
    expect(container.getAttribute('aria-label')).toContain('201');
  });
});

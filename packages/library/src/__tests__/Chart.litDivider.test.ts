// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DividerRect, OHLCBar } from '@tradecanvas/commons';
import { Chart } from '../Chart.js';
import { installChartStubs, sizedHost } from './chartTestEnv.js';

let host: HTMLDivElement;
let chart: Chart;

const HOUR = 3_600_000;
const bars: OHLCBar[] = Array.from({ length: 80 }, (_, i) => ({ time: 1_700_000_000_000 + i * HOUR, open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i, volume: 10 }));

beforeEach(() => {
  installChartStubs();
  host = sizedHost();
  host.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 400, width: 800, height: 400, x: 0, y: 0, toJSON: () => ({}) });
  chart = new Chart(host, {});
  chart.setData(bars);
  chart.addIndicator('rsi');
});

afterEach(() => {
  chart?.destroy();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The divider the chart hands its renderer to light. */
const lit = () => (chart as unknown as { engine: { renderCtx: { litDivider?: DividerRect | null } } }).engine.renderCtx.litDivider ?? null;
const frames = () => new Promise((r) => setTimeout(r, 80));
const moveTo = (x: number, y: number) => host.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true }));
const divider = () => (chart as unknown as { getResolvedLayout(): { dividers: DividerRect[] } }).getResolvedLayout().dividers[0];

describe('a pane’s divider under the pointer', () => {
  it('is handed to the renderer to light, and no longer once the pointer is off it', async () => {
    const d = divider();
    expect(lit()).toBeNull();
    moveTo(d.rect.x + 50, d.rect.y + 2);
    await frames();
    expect(lit()).toEqual(d);
    moveTo(d.rect.x + 50, d.rect.y - 80);
    await frames();
    expect(lit()).toBeNull();
  });

  it('is the divider where it is dragged, for a pane moved over the chart', async () => {
    const id = chart.getActiveIndicators()[0].instanceId;
    chart.setPanelPosition(id, 'top');
    await frames();
    const d = divider();
    moveTo(d.rect.x + 50, d.rect.y + 2);
    await frames();
    expect(lit()).toEqual(d);
    expect(lit()?.rect.y).toBeGreaterThan(20);
  });

  it('is not in a picture of the chart at another size', async () => {
    const d = divider();
    moveTo(d.rect.x + 50, d.rect.y + 2);
    await frames();
    const seen: unknown[] = [];
    const engine = (chart as unknown as { engine: { setRenderContext(ctx: { litDivider?: unknown }): void } }).engine;
    const set = engine.setRenderContext.bind(engine);
    engine.setRenderContext = (ctx) => { seen.push(ctx.litDivider ?? null); set(ctx); };
    chart.toCanvas({ width: 400, height: 300 });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0]).toBeNull();
  });
});

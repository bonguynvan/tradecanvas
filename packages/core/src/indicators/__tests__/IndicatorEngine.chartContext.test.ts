import { describe, it, expect } from 'vitest';
import type { DataSeries, IndicatorConfig, IndicatorOutput } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';

const BARS: DataSeries = Array.from({ length: 5 }, (_, i) => ({ time: i * 60_000, open: 1, high: 2, low: 0, close: 1, volume: 1 }));
const DARK = { background: '#131416', foreground: '#e8e9eb' };
const LIGHT = { background: '#ffffff', foreground: '#1a1c20' };

/** Says the colours and the bars in view it was computed with. */
class Probe extends IndicatorBase {
  seen: { colors: IndicatorConfig['chartColors']; range: IndicatorConfig['visibleRange'] }[] = [];
  readonly descriptor;
  constructor(id: string, reads: { readsChartColors?: boolean; readsVisibleRange?: boolean } = {}) {
    super();
    this.descriptor = { id, name: id, placement: 'overlay' as const, defaultConfig: {}, readsExchangeTimeZone: false, ...reads };
  }
  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    this.seen.push({ colors: config.chartColors, range: config.visibleRange });
    return { values: new IndicatorValueMap(), series: data.map(() => ({ value: 1 })) };
  }
}

function engineWith(...probes: Probe[]) {
  const engine = new IndicatorEngine();
  for (const probe of probes) engine.register(probe);
  return engine;
}

describe("the chart's colours, told to the indicators", () => {
  it('are in the config of those added before and after they are known, kept apart from the caller', () => {
    const probe = new Probe('a', { readsChartColors: true });
    const engine = engineWith(probe);
    const colors = { ...DARK };
    engine.setChartColors(colors);
    colors.background = '#000000';
    engine.getOutput(engine.addIndicator('a', {}, BARS));
    expect(probe.seen[0].colors).toEqual(DARK);
  });

  it('compute again only those that read them, and none for the same again', () => {
    const reads = new Probe('reads', { readsChartColors: true });
    const silent = new Probe('silent');
    const engine = engineWith(reads, silent);
    const id = engine.addIndicator('reads', {}, BARS);
    engine.addIndicator('silent', {}, BARS);
    expect(engine.setChartColors(DARK, BARS)).toBe(true);
    engine.getOutput(id);
    expect(engine.setChartColors({ ...DARK }, BARS)).toBe(false);
    expect(engine.setChartColors(LIGHT, BARS)).toBe(true);
    engine.getOutput(id);
    expect(reads.seen.map((s) => s.colors)).toEqual([undefined, DARK, LIGHT]);
    expect(silent.seen).toHaveLength(1);
    expect(engineWith(new Probe('b')).setChartColors(DARK, BARS)).toBe(false);
  });
});

describe('the bars in view, told to the indicators', () => {
  it('compute again only those that read them, and none for the same again', () => {
    const reads = new Probe('reads', { readsVisibleRange: true });
    const silent = new Probe('silent', { readsChartColors: true });
    const engine = engineWith(reads, silent);
    const id = engine.addIndicator('reads', {}, BARS);
    engine.addIndicator('silent', {}, BARS);
    const range = { from: BARS[1].time, to: BARS[3].time };
    expect(engine.readsVisibleRange()).toBe(true);
    expect(engine.setVisibleRange(range, BARS)).toBe(true);
    engine.getOutput(id);
    expect(engine.setVisibleRange({ ...range }, BARS)).toBe(false);
    expect(reads.seen.map((s) => s.range)).toEqual([undefined, range]);
    expect(silent.seen).toHaveLength(1);
    expect(engineWith(new Probe('b')).readsVisibleRange()).toBe(false);
  });
});

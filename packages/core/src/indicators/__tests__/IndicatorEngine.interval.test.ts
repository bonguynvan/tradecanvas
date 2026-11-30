import { describe, it, expect } from 'vitest';
import type { DataSeries, IndicatorConfig, IndicatorOutput } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';

const BARS: DataSeries = Array.from({ length: 5 }, (_, i) => ({ time: i * 60_000, open: 1, high: 2, low: 0, close: 1, volume: 1 }));

/** Says the interval it was computed for, and counts its computations. */
class Probe extends IndicatorBase {
  seen: (string | undefined)[] = [];
  readonly descriptor;
  constructor(id: string, readsInterval?: boolean) {
    super();
    this.descriptor = { id, name: id, placement: 'panel' as const, defaultConfig: {}, readsExchangeTimeZone: false, ...(readsInterval === undefined ? {} : { readsInterval }) };
  }
  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    this.seen.push(config.interval);
    return { values: new IndicatorValueMap(), series: data.map(() => ({ value: 1 })) };
  }
}

function engineWith(...probes: Probe[]) {
  const engine = new IndicatorEngine();
  for (const probe of probes) engine.register(probe);
  return engine;
}

describe('the chart\'s interval, told to the indicators', () => {
  it('is in the config of those added before and after it is known', () => {
    const probe = new Probe('a', true);
    const engine = engineWith(probe);
    engine.addIndicator('a', {}, BARS);
    engine.setTimeframe('5m');
    const id = engine.addIndicator('a', {}, BARS);
    engine.getOutput(id);
    expect(probe.seen).toEqual([undefined, '5m']);
    engine.setTimeframe(null);
    engine.recalculateAll(BARS);
    expect(probe.seen.slice(2)).toEqual([undefined, undefined]);
  });

  it('computes again, before the next read, only those that say they read it', () => {
    const reads = new Probe('reads', true);
    const not = new Probe('not', false);
    const silent = new Probe('silent');
    const engine = engineWith(reads, not, silent);
    const id = engine.addIndicator('reads', {}, BARS);
    engine.addIndicator('not', {}, BARS);
    engine.addIndicator('silent', {}, BARS);
    engine.setTimeframe('1h', BARS);
    expect(reads.seen).toHaveLength(1);
    engine.getOutput(id);
    engine.setTimeframe('1h', BARS);
    engine.getOutput(id);
    expect([reads.seen, not.seen, silent.seen]).toEqual([[undefined, '1h'], [undefined], [undefined]]);
    expect(engine.readsInterval()).toBe(true);
    expect(engineWith(not).readsInterval()).toBe(false);
  });
});

import { describe, it, expect } from 'vitest';
import type { DataSeries, IndicatorConfig, IndicatorOutput, IndicatorSymbol } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';

const BARS: DataSeries = Array.from({ length: 5 }, (_, i) => ({ time: i * 60_000, open: 1, high: 2, low: 0, close: 1, volume: 1 }));

/** Says the symbol it was computed for, and counts its computations. */
class Probe extends IndicatorBase {
  seen: (IndicatorSymbol | undefined)[] = [];
  readonly descriptor;
  constructor(id: string, readsSymbol?: boolean) {
    super();
    this.descriptor = { id, name: id, placement: 'panel' as const, defaultConfig: {}, readsExchangeTimeZone: false, ...(readsSymbol === undefined ? {} : { readsSymbol }) };
  }
  calculate(data: DataSeries, config: IndicatorConfig): IndicatorOutput {
    this.seen.push(config.symbol);
    return { values: new IndicatorValueMap(), series: data.map(() => ({ value: 1 })) };
  }
}

function engineWith(...probes: Probe[]) {
  const engine = new IndicatorEngine();
  for (const probe of probes) engine.register(probe);
  return engine;
}

describe('the symbol of the chart, told to the indicators', () => {
  it('is in the config of those added before and after it is known', () => {
    const probe = new Probe('a', true);
    const engine = engineWith(probe);
    engine.addIndicator('a', {}, BARS);
    engine.setSymbol({ symbol: 'BTCUSDT', minTick: 0.01 });
    engine.getOutput(engine.addIndicator('a', {}, BARS));
    expect(probe.seen).toEqual([undefined, { symbol: 'BTCUSDT', minTick: 0.01 }]);
    engine.setSymbol(null);
    engine.recalculateAll(BARS);
    expect(probe.seen.slice(2)).toEqual([undefined, undefined]);
  });

  it('computes again, before the next read, only those that say they read it, and none for the same again', () => {
    const reads = new Probe('reads', true);
    const silent = new Probe('silent');
    const engine = engineWith(reads, silent);
    const id = engine.addIndicator('reads', {}, BARS);
    engine.addIndicator('silent', {}, BARS);
    expect(engine.setSymbol({ symbol: 'A' }, BARS)).toBe(true);
    expect(reads.seen).toHaveLength(1);
    engine.getOutput(id);
    expect(engine.setSymbol({ symbol: 'A' }, BARS)).toBe(false);
    engine.getOutput(id);
    expect([reads.seen, silent.seen]).toEqual([[undefined, { symbol: 'A' }], [undefined]]);
    // Nothing reads it: nothing moved.
    expect(engineWith(new Probe('b')).setSymbol({ symbol: 'A' }, BARS)).toBe(false);
  });

  it('is kept apart from what the caller holds', () => {
    const probe = new Probe('a', true);
    const engine = engineWith(probe);
    const info = { symbol: 'A' };
    engine.setSymbol(info);
    info.symbol = 'B';
    engine.addIndicator('a', {}, BARS);
    expect(probe.seen[0]).toEqual({ symbol: 'A' });
  });
});

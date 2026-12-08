import { describe, it, expect } from 'vitest';
import type { DataSeries, IndicatorComputeContext, IndicatorConfig, IndicatorOutput } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';

const BARS: DataSeries = Array.from({ length: 5 }, (_, i) => ({ time: i * 60_000, open: 1, high: 2, low: 0, close: 1, volume: 1 }));
const ETH: DataSeries = BARS.map((bar) => ({ ...bar, close: 7 }));

/** Reads the symbol named by its `symbol` input, and keeps the bars it was given of it. */
class Reader extends IndicatorBase {
  seen: (DataSeries | undefined)[] = [];
  readonly descriptor = { id: 'reader', name: 'Reader', placement: 'panel' as const, defaultConfig: { symbol: 'ETH' } };
  symbolsOf(config: IndicatorConfig): string[] {
    return [String(config.params.symbol)];
  }
  calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
    this.seen.push(context?.symbolSeries(String(config.params.symbol)));
    return { values: new IndicatorValueMap(), series: data.map(() => ({ value: 1 })) };
  }
}

describe('the other symbols an indicator reads', () => {
  it('are those its plugin names for its inputs, and the symbol of those that compare with one', () => {
    const engine = new IndicatorEngine();
    engine.register(new Reader());
    const reader = engine.addIndicator('reader', { symbol: ' ETH ' });
    expect(engine.getSymbolsRead(reader)).toEqual(['ETH']);
    engine.updateIndicator(reader, { symbol: '' });
    expect(engine.getSymbolsRead(reader)).toEqual([]);
    expect(engine.getSymbolsRead('nothing')).toEqual([]);
  });

  it('reach its computation through the chart’s source of other symbols’ bars', () => {
    const engine = new IndicatorEngine();
    const reader = new Reader();
    engine.register(reader);
    engine.addIndicator('reader', {}, BARS);
    expect(reader.seen).toEqual([undefined]);
    const held = new Map([['ETH', ETH]]);
    engine.setSymbolSeriesSource((symbol) => held.get(symbol));
    engine.recalculateAll(BARS);
    expect(reader.seen[1]).toBe(ETH);
  });
});

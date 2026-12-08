import { describe, it, expect } from 'vitest';
import type { DataSeries, IndicatorComputeContext, IndicatorConfig, IndicatorIntervalRead, IndicatorOutput, TimeFrame } from '@tradecanvas/commons';
import { intervalReadKey } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { IndicatorBase } from '../IndicatorBase.js';
import { IndicatorValueMap } from '../IndicatorValueMap.js';

const BARS: DataSeries = Array.from({ length: 5 }, (_, i) => ({ time: i * 300_000, open: 1, high: 2, low: 0, close: 1, volume: 1 }));
const MINUTES: DataSeries = Array.from({ length: 25 }, (_, i) => ({ time: i * 60_000, open: 1, high: 2, low: 0, close: 1, volume: i }));

/** Reads the chart's symbol at the interval named by its `inner` input, and another symbol's at one minute. */
class Inside extends IndicatorBase {
  seen: (DataSeries | undefined)[] = [];
  readonly descriptor = { id: 'inside', name: 'Inside', placement: 'panel' as const, defaultConfig: { inner: '1m' } };
  intervalsOf(config: IndicatorConfig): IndicatorIntervalRead[] {
    return [{ interval: String(config.params.inner) as TimeFrame }, { interval: '1m', symbol: ' ETH ' }];
  }
  calculate(data: DataSeries, config: IndicatorConfig, context?: IndicatorComputeContext): IndicatorOutput {
    this.seen.push(context?.intervalSeries?.(String(config.params.inner) as TimeFrame));
    return { values: new IndicatorValueMap(), series: data.map(() => ({ value: 1 })) };
  }
}

describe('the bars at other intervals an indicator reads', () => {
  it('are those its plugin names for its inputs, the symbol trimmed', () => {
    const engine = new IndicatorEngine();
    engine.register(new Inside());
    const inside = engine.addIndicator('inside', { inner: '3m' });
    expect(engine.getIntervalsRead(inside)).toEqual([{ interval: '3m' }, { interval: '1m', symbol: 'ETH' }]);
    expect(engine.getIntervalsRead('nothing')).toEqual([]);
  });

  it('leave out a read named twice, and one with no interval', () => {
    class Twice extends Inside {
      intervalsOf(): IndicatorIntervalRead[] {
        return [{ interval: '1m' }, { interval: '1m', symbol: '' }, { interval: '' as TimeFrame }];
      }
    }
    const engine = new IndicatorEngine();
    engine.register(new Twice());
    expect(engine.getIntervalsRead(engine.addIndicator('inside'))).toEqual([{ interval: '1m' }]);
  });

  it('reach its computation through the chart’s source of them', () => {
    const engine = new IndicatorEngine();
    const inside = new Inside();
    engine.register(inside);
    engine.addIndicator('inside', {}, BARS);
    expect(inside.seen).toEqual([undefined]);
    const held = new Map([[intervalReadKey('1m'), MINUTES]]);
    engine.setIntervalSeriesSource((interval, symbol) => held.get(intervalReadKey(interval, symbol)));
    engine.recalculateAll(BARS);
    expect(inside.seen[1]).toBe(MINUTES);
  });
});

import { describe, it, expect } from 'vitest';
import type { DataSeries, IndicatorConfig, IndicatorDescriptor, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { indicatorConfig } from './fixtures.js';
import { makeBars, tick } from './tickParity.js';

/** The closes summed, in a list of one to see that a state's lists are copied; it throws at a bar whose volume is negative. */
class ClosesSummed extends RunningIndicator<{ sums: number[] }> {
  descriptor: IndicatorDescriptor = { id: 'summed', name: 'Summed', placement: 'panel', defaultConfig: {} };
  steps = 0;

  protected settings(config: IndicatorConfig): IndicatorConfig {
    return config;
  }

  protected begin(): { sums: number[] } {
    return { sums: [0] };
  }

  protected step(state: { sums: number[] }, data: DataSeries, i: number): IndicatorValue {
    this.steps++;
    if (data[i].volume < 0) throw new Error('no volume');
    state.sums[0] += data[i].close;
    return { value: state.sums[0] };
  }
}

const CONFIG = indicatorConfig('summed', {});

describe('an indicator that carries a state from bar to bar', () => {
  it('takes one step for a tick, and as many as the bars that came for new ones', () => {
    const plugin = new ClosesSummed();
    const all = makeBars(60);
    const out = plugin.calculate(all.slice(0, 50), CONFIG);
    plugin.steps = 0;

    plugin.update(all.slice(0, 50), CONFIG, out, 49);
    const forTick = plugin.steps;
    plugin.update(all, CONFIG, out, 49);

    expect(forTick).toBe(1);
    expect(plugin.steps - forTick).toBe(11);
    expect(out.series).toEqual(plugin.calculate(all, CONFIG).series);
  });

  it('goes on from where it was after a step threw part way through new bars', () => {
    const plugin = new ClosesSummed();
    const all = makeBars(60);
    const out = plugin.calculate(all.slice(0, 50), CONFIG);
    const broken = [...all];
    broken[55] = { ...all[55], volume: -1 };

    expect(() => plugin.update(broken, CONFIG, out, 49)).toThrow('no volume');
    const mended = [...all];
    mended[49] = tick(all[49], 1.01);

    expect(plugin.update(mended, CONFIG, out, 49)).toBe(out);
    expect(out.series).toEqual(plugin.calculate(mended, CONFIG).series);
  });

  it('keeps no state of no bars, and computes them all when the first come', () => {
    const plugin = new ClosesSummed();
    const out = plugin.calculate([], CONFIG);

    expect(out.series).toEqual([]);
    expect(plugin.workerState(out)).toBeUndefined();
    expect(plugin.update(makeBars(3), CONFIG, out, 0)).toBeNull();
  });

  it('takes no state that is not of the last bar of the output it comes with', () => {
    const plugin = new ClosesSummed();
    const bars = makeBars(20);
    const out = plugin.calculate(bars, CONFIG);
    const longer = plugin.calculate(makeBars(25), CONFIG);
    const copy = { values: new Map(out.values.entries()), series: [...out.series!] } as unknown as typeof out;

    plugin.adoptWorkerState(copy, structuredClone(plugin.workerState(longer)));

    expect(plugin.update(bars, CONFIG, copy, 19)).toBeNull();
  });

  it('hands over what it keeps beside an output, and takes it for another', () => {
    const plugin = new ClosesSummed();
    const bars = makeBars(20);
    const out = plugin.calculate(bars, CONFIG);
    const other = new ClosesSummed();
    const copy = { values: new Map(out.values.entries()), series: [...out.series!] } as unknown as typeof out;

    other.adoptWorkerState(copy, structuredClone(plugin.workerState(out)));
    other.adoptWorkerState({ values: out.values, series: [] }, undefined);
    const ticked = [...bars];
    ticked[19] = tick(bars[19], 0.99);

    expect(other.update(ticked, CONFIG, copy, 19)).toBe(copy);
    expect(copy.series).toEqual(plugin.calculate(ticked, CONFIG).series);
  });
});

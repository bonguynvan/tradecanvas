import { describe, expect, it } from 'vitest';
import type { OHLCBar, TimeFrame } from '@tradecanvas/commons';
import { defineScript, scriptIndicator, ScriptRun, type ScriptRunOptions } from '../index.js';
import { seededBars } from './bars.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A Thursday. */
const START = Date.UTC(2026, 9, 1);

/** Bars `step` ms apart from `from`, in ms or, with `unit` 1000, in seconds. */
const barsOf = (count: number, step: number, { from = START, unit = 1 } = {}): OHLCBar[] =>
  seededBars(count).map((bar, i) => ({ ...bar, time: (from + i * step) / unit }));

interface Read { interval: TimeFrame; live?: boolean; atClose?: boolean; symbol?: string }

/** A script that draws the close of a higher interval. */
const closes = ({ interval, ...options }: Read) => defineScript({
  id: 'closes',
  name: 'Closes',
  overlay: true,
  setup({ plot, request }) {
    const close = request.security(interval, () => (bar) => bar.close, options);
    const line = plot('Close');
    return (bar) => { line.set(close(bar)); };
  },
});

/** `bars` with the first `loaded` of them loaded and the rest fed one at a time. */
const fed = (read: Read, bars: readonly OHLCBar[], loaded: number, options: ScriptRunOptions = {}) => {
  const run = new ScriptRun(closes(read), {}, options);
  run.load(bars.slice(0, loaded));
  for (const bar of bars.slice(loaded)) run.next(bar);
  return run;
};
const valuesOf = (run: ScriptRun) => Array.from(run.output.plots[0].values);

describe('a higher interval read on a chart that starts with one bar', () => {
  const NEW_YORK = { exchangeTimeZone: 'America/New_York' };
  const cases: [string, Read, OHLCBar[], ScriptRunOptions][] = [
    ['the day at its close, on hours', { interval: '1d', atClose: true }, barsOf(200, HOUR), {}],
    ['the day at its close, on hours in seconds', { interval: '1d', atClose: true }, barsOf(200, HOUR, { unit: 1000 }), {}],
    ['a first bar that closes its day', { interval: '1d', atClose: true }, barsOf(200, HOUR, { from: START + 23 * HOUR }), {}],
    ['the closed day', { interval: '1d' }, barsOf(200, HOUR), NEW_YORK],
    ['the forming day', { interval: '1d', live: true }, barsOf(200, HOUR), NEW_YORK],
    // Dated days: read as the dates they name, not as the evening before in New York.
    ['the week at its close, on dated days', { interval: '1w', atClose: true }, barsOf(200, DAY), NEW_YORK],
    ['the closed week, on dated days', { interval: '1w' }, barsOf(200, DAY), NEW_YORK],
  ];

  it.each(cases)('reads %s as with every bar loaded', (_name, read, bars, options) => {
    const whole = valuesOf(fed(read, bars, bars.length, options));
    for (const loaded of [1, 2, 100]) expect(valuesOf(fed(read, bars, loaded, options)), `${loaded} loaded`).toEqual(whole);
  });

  it('does not stop on a gap of days after its first bar, nor on an interval said too long', () => {
    const gapped = [...barsOf(1, HOUR), ...barsOf(100, HOUR, { from: START + 3 * DAY })];
    const run = fed({ interval: '1d', atClose: true }, gapped, 1);
    expect(run.errors).toEqual([]);
    expect(valuesOf(run).slice(2)).toEqual(valuesOf(fed({ interval: '1d', atClose: true }, gapped, gapped.length)).slice(2));
    for (const symbol of [undefined, 'OTHER']) {
      const options: ScriptRunOptions = { interval: '1d', symbolSeries: { OTHER: barsOf(1, HOUR) } };
      expect(fed({ interval: '4h', symbol }, barsOf(1, HOUR), 1, options).errors).toEqual([]);
    }
  });

  it('goes by the bars loaded, not by an interval they are not at', () => {
    const cases: [Read, OHLCBar[], ScriptRunOptions][] = [
      [{ interval: '1w' }, barsOf(100, DAY), { interval: '1h', ...NEW_YORK }],
      [{ interval: '1d', atClose: true }, barsOf(100, HOUR), { interval: '1m' }],
    ];
    for (const [read, bars, options] of cases) {
      expect(valuesOf(fed(read, bars, 100, options))).toEqual(valuesOf(fed(read, bars, 100, { ...options, interval: undefined })));
    }
    for (const symbol of [undefined, 'OTHER']) {
      const options: ScriptRunOptions = { symbolSeries: { OTHER: barsOf(5, HOUR) } };
      expect(fed({ interval: '15m', symbol }, barsOf(5, HOUR), 5, options).errors[0].message).toMatch(/they are 60 minutes apart/);
    }
  });

  it('reads on past a weekend between its first two bars, where the interval is known', () => {
    // Friday's last hour, then Monday's on.
    const friday = START + DAY + 20 * HOUR;
    const bars = [...barsOf(1, HOUR, { from: friday }), ...barsOf(100, HOUR, { from: START + 4 * DAY })];
    for (const read of [{ interval: '1d', atClose: true }, { interval: '1d' }] as const) {
      const whole = valuesOf(fed(read, bars, bars.length, { interval: '1h', ...NEW_YORK }));
      for (const loaded of [1, 2]) {
        const run = fed(read, bars, loaded, { interval: '1h', ...NEW_YORK });
        expect(run.errors).toEqual([]);
        expect(valuesOf(run)).toEqual(whole);
      }
    }
  });

  it('takes a gap between its first two bars for the spacing no longer than until bars come closer', () => {
    const bars = [...barsOf(1, HOUR), ...barsOf(100, HOUR, { from: START + 8 * HOUR })];
    const read: Read = { interval: '1d', atClose: true };
    const whole = valuesOf(fed(read, bars, bars.length));
    for (const loaded of [1, 2]) expect(valuesOf(fed(read, bars, loaded)).slice(2)).toEqual(whole.slice(2));
  });

  it('reads another symbol so too', () => {
    const bars = barsOf(100, HOUR);
    const other = barsOf(100, HOUR).map((bar) => ({ ...bar, close: bar.close + 1000, high: bar.high + 1000 }));
    for (const options of [{ live: true }, { atClose: true }, {}]) {
      const read: Read = { interval: '1d', symbol: 'OTHER', ...options };
      const given: ScriptRunOptions = { interval: '1h', symbolSeries: { OTHER: other } };
      expect(valuesOf(fed(read, bars, 1, given))).toEqual(valuesOf(fed(read, bars, bars.length, given)));
    }
  });

  it('is drawn on a chart fed from its first bar as on one loaded whole', () => {
    const bars = barsOf(100, HOUR);
    const config = { id: 'closes', instanceId: 'c', params: {}, interval: '1h' as const };
    const data = bars.slice(0, 1);
    const indicator = scriptIndicator(closes({ interval: '1d', atClose: true }));
    let output = indicator.calculate(data, config);
    for (let i = 1; i < bars.length; i++) {
      data.push(bars[i]);
      output = indicator.update!(data, config, output, i)!;
    }
    expect(output.series).toEqual(scriptIndicator(closes({ interval: '1d', atClose: true })).calculate(bars, config).series);
  });
});

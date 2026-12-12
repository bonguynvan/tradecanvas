import { describe, it, expect } from 'vitest';
import { defineScript } from '../defineScript.js';
import { MOST_LOG_TEXT, MOST_LOGS, SETUP_BAR } from '../logs.js';
import { ScriptRun } from '../ScriptRun.js';
import { seededBars } from './bars.js';

const BARS = seededBars(6);
const [FIRST, SECOND, THIRD] = BARS;
const lines = (run: ScriptRun) => run.logs.map((line) => `${line.bar} ${line.level} ${line.message}`);

/** A line a bar at each level, the close in the first. */
const talker = defineScript({
  id: 'talker',
  name: 'Talker',
  setup({ log }) {
    return (bar) => {
      log.info(`close ${bar.close}`);
      if (bar.index === 1) log.warning(`second ${bar.live ? 'live' : 'closed'}`);
      if (bar.index === 2) log.error('third');
    };
  },
});

describe('the lines a script logs', () => {
  it('keeps those of the bars loaded, each with its bar, its time and its level', () => {
    const run = new ScriptRun(talker);

    run.load([FIRST, SECOND, THIRD]);

    expect(run.logs).toEqual([
      { bar: 0, time: FIRST.time, level: 'info', message: `close ${FIRST.close}` },
      { bar: 1, time: SECOND.time, level: 'info', message: `close ${SECOND.close}` },
      { bar: 1, time: SECOND.time, level: 'warning', message: 'second closed' },
      { bar: 2, time: THIRD.time, level: 'info', message: `close ${THIRD.close}` },
      { bar: 2, time: THIRD.time, level: 'error', message: 'third' },
    ]);
  });

  it('holds only what the last run of the live bar said, not a line a tick', () => {
    const run = new ScriptRun(talker);
    run.load([FIRST, SECOND]);

    run.tick({ ...SECOND, close: 50 });
    run.tick({ ...SECOND, close: 51 });

    expect(lines(run)).toEqual([`0 info close ${FIRST.close}`, '1 info close 51', '1 warning second live']);
  });

  it('holds what a bar said as it closed, then what the new bar says', () => {
    const run = new ScriptRun(talker);
    run.load([FIRST, SECOND]);
    run.tick({ ...SECOND, close: 50 });

    run.next(THIRD);

    expect(lines(run)).toEqual([
      `0 info close ${FIRST.close}`,
      '1 info close 50',
      '1 warning second closed',
      `2 info close ${THIRD.close}`,
      '2 error third',
    ]);
  });

  it('keeps what a bar said before it threw, with where it stopped', () => {
    const thrower = defineScript({
      id: 'thrower',
      name: 'Thrower',
      setup({ log }) {
        return (bar) => {
          log.info(`at ${bar.index}`);
          if (bar.index === 1) throw new Error('no further');
          log.info(`past ${bar.index}`);
        };
      },
    });
    const run = new ScriptRun(thrower);

    run.load([FIRST, SECOND, THIRD]);

    expect(lines(run)).toEqual(['0 info at 0', '0 info past 0', '1 info at 1']);
    expect(run.errors.map((error) => [error.bar, error.message])).toEqual([[1, 'no further']]);
  });

  it('says again what a bar it stopped on says, once a tick runs it through', () => {
    const picky = defineScript({
      id: 'picky',
      name: 'Picky',
      setup({ log }) {
        return (bar) => {
          log.info(`at ${bar.close}`);
          if (bar.close < 0) throw new Error('below zero');
          log.info('through');
        };
      },
    });
    const run = new ScriptRun(picky);
    run.load([FIRST, { ...SECOND, close: -1 }]);
    const stopped = lines(run);

    run.tick({ ...SECOND, close: 7 });

    expect(stopped).toEqual([`0 info at ${FIRST.close}`, '0 info through', '1 info at -1']);
    expect(lines(run)).toEqual([`0 info at ${FIRST.close}`, '0 info through', '1 info at 7', '1 info through']);
    expect(run.errors).toEqual([]);
  });

  it('keeps the latest lines only, however many a run says', () => {
    const many = defineScript({
      id: 'many',
      name: 'Many',
      setup({ log }) {
        return (bar) => {
          for (let k = 0; k < 400; k++) log.info(`${bar.index}.${k}`);
        };
      },
    });
    const run = new ScriptRun(many);

    run.load(BARS);

    expect(run.logs).toHaveLength(MOST_LOGS);
    expect(run.logs[0].message).toBe('3.200');
    expect(run.logs[MOST_LOGS - 1].message).toBe('5.399');
  });

  it('still holds only the last run of the live bar once lines were let go', () => {
    const many = defineScript({
      id: 'many',
      name: 'Many',
      setup({ log }) {
        return (bar) => {
          for (let k = 0; k < 700; k++) log.info(`${bar.index}.${k} at ${bar.close}`);
        };
      },
    });
    const run = new ScriptRun(many);
    run.load([FIRST, SECOND, THIRD]);

    for (let k = 0; k < 5; k++) run.tick({ ...THIRD, close: 90 + k });

    expect(run.logs).toHaveLength(MOST_LOGS);
    expect(run.logs.filter((line) => line.bar === 2)).toHaveLength(700);
    expect(run.logs.every((line) => line.bar !== 2 || line.message.endsWith(' at 94'))).toBe(true);
    expect(run.logs[0].message).toBe(`1.400 at ${SECOND.close}`);
  });

  it('brings back no line it let go when the live bar then says less', () => {
    const fewer = defineScript({
      id: 'fewer',
      name: 'Fewer',
      setup({ log }) {
        return (bar) => {
          for (let k = 0; k < (bar.close > 1000 ? 10 : 700); k++) log.info(`${bar.index}.${k}`);
        };
      },
    });
    const run = new ScriptRun(fewer);
    run.load([FIRST, SECOND, THIRD]);

    run.tick({ ...THIRD, close: 2000 });

    // The second bar's last 300 were all that was left of the bars before.
    expect(run.logs).toHaveLength(310);
    expect(run.logs[0].message).toBe('1.400');
    expect(run.logs[309].message).toBe('2.9');
  });

  it('gives lines that stay as they were read, whatever runs after', () => {
    const run = new ScriptRun(talker);
    run.load([FIRST, SECOND]);
    const read = run.logs;
    const before = read.map((line) => line.message);

    run.tick({ ...SECOND, close: SECOND.close + 1 });
    run.next(THIRD);

    expect(read.map((line) => line.message)).toEqual(before);
    expect(run.logs).not.toBe(read);
    // Nothing said since: the same lines, not a copy made on each read.
    expect(run.logs).toBe(run.logs);
  });

  it('keeps what a live bar said before it threw, once a new bar comes and the script stays stopped', () => {
    const fragile = defineScript({
      id: 'fragile',
      name: 'Fragile',
      setup({ log }) {
        return (bar) => {
          log.info(`at ${bar.index}`);
          if (bar.close < 0) throw new Error('below zero');
          log.info(`past ${bar.index}`);
        };
      },
    });
    const run = new ScriptRun(fragile);
    run.load([FIRST, SECOND]);

    run.tick({ ...SECOND, close: -1 });
    run.next(THIRD);
    run.tick({ ...THIRD, close: THIRD.close + 1 });

    expect(lines(run)).toEqual(['0 info at 0', '0 info past 0', '1 info at 1']);
  });

  it('files a line said while a higher interval is read under the bar that read it, once however often it ticks', () => {
    const reader = defineScript({
      id: 'reader',
      name: 'Reader',
      setup({ log, request }) {
        const hourly = request.security('1h', () => (bar) => {
          log.info(`hour ${bar.index}`);
          return bar.close;
        }, { live: true });
        return (bar) => {
          hourly(bar);
          log.info(`bar ${bar.index}`);
        };
      },
    });
    const run = new ScriptRun(reader, {}, { interval: '15m' });
    run.load(BARS.slice(0, 4));
    const loaded = lines(run);

    for (let k = 1; k <= 5; k++) run.tick({ ...BARS[3], close: BARS[3].close + k });

    expect(loaded.filter((line) => line.includes(' bar '))).toEqual(['0 info bar 0', '1 info bar 1', '2 info bar 2', '3 info bar 3']);
    expect(loaded.some((line) => line.includes(' hour '))).toBe(true);
    expect(lines(run)).toEqual(loaded);
  });

  it('writes what is no text as one, and cuts a line too long', () => {
    const odd = defineScript({
      id: 'odd',
      name: 'Odd',
      setup({ log }) {
        return () => {
          log.info(42 as never);
          log.info(undefined as never);
          log.info('x'.repeat(MOST_LOG_TEXT + 10));
        };
      },
    });
    const run = new ScriptRun(odd);

    run.load([FIRST]);

    expect(run.logs.map((line) => line.message.length)).toEqual([2, 9, MOST_LOG_TEXT]);
    expect(run.logs[0].message).toBe('42');
  });

  it('keeps what the setup says as of no bar, through every tick', () => {
    const early = defineScript({
      id: 'early',
      name: 'Early',
      inputs: { length: { default: 14, kind: 'int' } },
      setup({ log, inputs }) {
        log.info(`length ${inputs.length}`);
        return (bar) => log.info(`bar ${bar.index}`);
      },
    });
    const run = new ScriptRun(early, { length: 9 });
    run.load([FIRST, SECOND]);

    run.tick(SECOND);

    expect(run.logs[0].bar).toBe(SETUP_BAR);
    expect(Number.isNaN(run.logs[0].time)).toBe(true);
    expect(lines(run)).toEqual([`${SETUP_BAR} info length 9`, '0 info bar 0', '1 info bar 1']);
  });

  it('starts over when its bars are loaded again', () => {
    const run = new ScriptRun(talker);
    run.load([FIRST, SECOND, THIRD]);

    run.load([FIRST]);

    expect(lines(run)).toEqual([`0 info close ${FIRST.close}`]);
  });

  it('has none for a script that logs nothing', () => {
    const quiet = defineScript({ id: 'quiet', name: 'Quiet', setup: ({ plot }) => { const line = plot('Close'); return (bar) => line.set(bar.close); } });
    const run = new ScriptRun(quiet);

    run.load(BARS);

    expect(run.logs).toEqual([]);
  });
});

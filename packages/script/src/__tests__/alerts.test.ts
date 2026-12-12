import { describe, it, expect } from 'vitest';
import { defineScript } from '../defineScript.js';
import { MOST_ALERT_TEXT, MOST_ALERTS_A_BAR } from '../alerts.js';
import { ScriptRun } from '../ScriptRun.js';
import { seededBars } from './bars.js';

const BARS = seededBars(6);
const [FIRST, SECOND, THIRD, FOURTH] = BARS;
const messages = (run: ScriptRun) => run.alerts.map((alert) => alert.message);

/** Sends on every bar, at each of the three frequencies. */
const sender = defineScript({
  id: 'sender',
  name: 'Sender',
  setup({ alert }) {
    const once = alert({ title: 'Once' });
    const atClose = alert({ title: 'At close', frequency: 'close' });
    const each = alert({ frequency: 'all' });
    return (bar) => {
      once.send(`once ${bar.index}`);
      atClose.send(`close ${bar.index} ${bar.close}`);
      each.send(`all ${bar.index}`);
    };
  },
});

describe('alerts a script sends', () => {
  it('sends nothing for the bars loaded', () => {
    const run = new ScriptRun(sender);

    run.load(BARS);

    expect(run.alerts).toEqual([]);
  });

  it('sends once a bar on the first tick that asks, and each tick at every one', () => {
    const run = new ScriptRun(sender);
    run.load([FIRST, SECOND]);

    run.tick({ ...SECOND, close: SECOND.close + 1 });
    const first = messages(run);
    run.tick({ ...SECOND, close: SECOND.close + 2 });
    const second = messages(run);

    expect(first).toEqual(['once 1', 'all 1']);
    expect(second).toEqual(['all 1']);
  });

  it('sends at the close with the bar as it closed, and the new bar after it', () => {
    const run = new ScriptRun(sender);
    run.load([FIRST, SECOND]);
    run.tick({ ...SECOND, close: 250 });

    run.next(THIRD);

    expect(messages(run)).toEqual(['close 1 250', 'all 1', 'once 2', 'all 2']);
    expect(run.alerts[0]).toEqual({ bar: 1, time: SECOND.time, message: 'close 1 250', title: 'At close' });
    expect(run.alerts[1]).toEqual({ bar: 1, time: SECOND.time, message: 'all 1' });
  });

  it('sends once a bar at its close when no tick came before', () => {
    const run = new ScriptRun(sender);
    run.load([FIRST, SECOND]);

    run.next(THIRD);

    expect(messages(run)).toContain('once 1');
  });

  it('holds only what the last tick or bar sent', () => {
    const run = new ScriptRun(sender);
    run.load([FIRST, SECOND]);
    run.next(THIRD);

    run.load(BARS);

    expect(run.alerts).toEqual([]);
  });

  it('follows a feed through update', () => {
    const run = new ScriptRun(sender);
    run.load([FIRST, SECOND]);

    const kind = run.update(THIRD);
    const atBar = messages(run);
    run.update({ ...THIRD, close: THIRD.close + 1 });
    const atTick = messages(run);
    run.update(FOURTH);

    expect(kind).toBe('bar');
    expect(atBar).toContain('close 1 ' + SECOND.close);
    expect(atTick).toEqual(['all 2']);
    expect(messages(run)).toEqual([`close 2 ${THIRD.close + 1}`, 'all 2', 'once 3', 'all 3']);
  });

  it('sends nothing of a bar the script stopped on', () => {
    const thrower = defineScript({
      id: 'thrower',
      name: 'Thrower',
      setup({ alert }) {
        const tell = alert({ frequency: 'all' });
        return (bar) => {
          tell.send('before');
          if (bar.live && bar.close > 1000) throw new Error('too high');
        };
      },
    });
    const run = new ScriptRun(thrower);
    run.load([FIRST, SECOND]);

    run.tick({ ...SECOND, close: 2000 });
    const stopped = messages(run);
    run.tick(SECOND);

    expect(stopped).toEqual([]);
    expect(messages(run)).toEqual(['before']);
  });

  it('sends once a bar again after a bar whose alert was not sent', () => {
    const thrower = defineScript({
      id: 'onceThrower',
      name: 'Once thrower',
      setup({ alert }) {
        const tell = alert();
        return (bar) => {
          tell.send('once');
          if (bar.close > 1000) throw new Error('too high');
        };
      },
    });
    const run = new ScriptRun(thrower);
    run.load([FIRST, SECOND]);
    run.tick({ ...SECOND, close: 2000 });

    run.tick(SECOND);

    expect(messages(run)).toEqual(['once']);
  });

  it('cuts a long message and writes what is no text as one', () => {
    const wordy = defineScript({
      id: 'wordy',
      name: 'Wordy',
      setup({ alert }) {
        const tell = alert({ frequency: 'all' });
        return () => {
          tell.send('x'.repeat(MOST_ALERT_TEXT + 50));
          tell.send(42 as unknown as string);
        };
      },
    });
    const run = new ScriptRun(wordy);
    run.load([FIRST, SECOND]);

    run.tick(SECOND);

    expect(run.alerts[0].message).toHaveLength(MOST_ALERT_TEXT);
    expect(run.alerts[1].message).toBe('42');
  });

  it('stops a script that sends more alerts a bar than a run keeps', () => {
    const flood = defineScript({
      id: 'flood',
      name: 'Flood',
      setup({ alert }) {
        const tell = alert({ frequency: 'all' });
        return () => {
          for (let i = 0; i <= MOST_ALERTS_A_BAR; i++) tell.send(`alert ${i}`);
        };
      },
    });
    const run = new ScriptRun(flood);
    run.load([FIRST, SECOND]);

    run.tick(SECOND);

    expect(run.alerts).toEqual([]);
    expect(run.errors).toHaveLength(1);
    expect(run.errors[0].message).toContain(`at most ${MOST_ALERTS_A_BAR} alerts`);
  });

  it('stops a script that catches the error of sending too many', () => {
    const quiet = defineScript({
      id: 'quiet',
      name: 'Quiet',
      setup({ alert }) {
        const tell = alert({ frequency: 'all' });
        return () => {
          for (let i = 0; i <= MOST_ALERTS_A_BAR; i++) {
            try {
              tell.send(`alert ${i}`);
            } catch {
              // Going on all the same.
            }
          }
        };
      },
    });
    const run = new ScriptRun(quiet);
    run.load([FIRST, SECOND]);

    run.tick(SECOND);

    expect(run.alerts).toEqual([]);
    expect(run.errors[0].message).toContain(`at most ${MOST_ALERTS_A_BAR} alerts`);
  });

  it('does not send once a bar again when the bars are loaded again', () => {
    const run = new ScriptRun(sender);
    run.load([FIRST, SECOND]);
    run.tick(SECOND);

    run.load([FIRST, SECOND]);
    run.tick({ ...SECOND, close: SECOND.close + 1 });
    const sameBar = messages(run);
    run.next(THIRD);

    expect(sameBar).toEqual(['all 1']);
    expect(messages(run)).toContain('once 2');
  });

  it('holds nothing after an update that ran no bar', () => {
    const run = new ScriptRun(sender);
    run.load([FIRST, SECOND]);
    run.update(THIRD);

    const kind = run.update(FIRST);

    expect(kind).toBe('reload');
    expect(run.alerts).toEqual([]);
  });

  it('sends nothing for a first bar that comes as a tick', () => {
    const run = new ScriptRun(sender);

    run.tick(FIRST);

    expect(run.alerts).toEqual([]);
  });

  it('refuses an alert made on a bar, and a frequency it does not know', () => {
    const late = defineScript({
      id: 'late',
      name: 'Late',
      setup({ alert }) {
        return () => {
          alert();
        };
      },
    });
    const run = new ScriptRun(late);
    run.load([FIRST]);
    const odd = defineScript({
      id: 'odd',
      name: 'Odd',
      setup({ alert }) {
        alert({ frequency: 'hourly' as never });
        return () => {};
      },
    });

    expect(run.errors[0].message).toContain("in a script's setup");
    expect(() => new ScriptRun(odd)).toThrow(/frequency/);
  });
});

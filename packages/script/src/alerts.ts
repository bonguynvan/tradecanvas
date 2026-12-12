/**
 * The alerts a script sends itself, with words of its own for each.
 *
 * An `alertCondition` names a moment a viewer may set an alert on; an
 * `alert` is sent by the script, as it runs. The bars loaded send none: an
 * alert is of a tick, or of a bar that came or closed, after them. So a run
 * loaded again (another input, the bars again) says nothing twice.
 */

import type { IndicatorAlert, IndicatorConfig } from '@tradecanvas/commons';
import { currentScope, type Scope } from './scope.js';

/**
 * How often an alert is sent, of the times a bar asks: `'bar'` once a bar,
 * the first time it asks; `'close'` only as the bar closes; `'all'` each
 * time, a tick each.
 */
export type AlertFrequency = 'bar' | 'close' | 'all';

export interface AlertOptions {
  /** Its name, told with each alert it sends; unset: none. */
  title?: string;
  /** Unset: `'bar'`. */
  frequency?: AlertFrequency;
}

export interface AlertHandle {
  /**
   * Send an alert for this bar, in these words: what is no text is written
   * as one, and words past 4,096 characters are cut. Whether it is sent is
   * the alert's frequency's to say, and nothing is for the bars loaded.
   */
  send(message: string): void;
}

/** An alert a script sent. */
export interface ScriptAlert {
  /** The bar it was sent on, by its index. */
  readonly bar: number;
  /** That bar's time, ms since the epoch. */
  readonly time: number;
  readonly message: string;
  /** The name its alert was made with. */
  readonly title?: string;
}

/**
 * The bars whose alerts a chart is told: its last two, the live one and the
 * one that just closed. Bars that come many at once (a reconnect's, a
 * backfill's) were never live on this chart, and theirs are passed over.
 */
const LIVE_BARS = 2;

/** Of `sent`, the alerts a chart of `bars` bars is told: those of its live bars, as it is told them. */
export function alertsToTell(sent: readonly ScriptAlert[], bars: number): IndicatorAlert[] {
  return sent.filter((alert) => alert.bar >= bars - LIVE_BARS).map(alertOf);
}

/**
 * What an instance's memory of when its alerts sent is of: its symbol and
 * its interval, as far as the chart knows them. Another symbol's bar at the
 * same time is another bar, and sends its own.
 */
export function marketKey(config: Pick<IndicatorConfig, 'symbol' | 'interval'>): string {
  return `${config.symbol?.symbol ?? ''}|${config.interval ?? ''}`;
}

/** An alert as a chart is told it: of a time, not of a place among a run's bars. */
export function alertOf({ time, message, title }: ScriptAlert): IndicatorAlert {
  return { time, message, ...(title === undefined ? {} : { title }) };
}

/** The longest an alert's words may be: sent on to a page, a hook, a chat. */
export const MOST_ALERT_TEXT = 4096;
/** The most alerts one run of a bar sends: past it the script stops there. */
export const MOST_ALERTS_A_BAR = 100;
/** The alerts a script declares whose last sending a worker tells the page: one past them may send once a bar again when its run is loaded again. */
export const MOST_ALERT_TIMES = 1000;

const FREQUENCIES: readonly AlertFrequency[] = ['bar', 'close', 'all'];

interface Sender {
  readonly title?: string;
  readonly frequency: AlertFrequency;
  /**
   * The time of the bar it last sent on, at once a bar: not put back on a
   * tick, or each tick would send. A time, not a place, so it holds when the
   * bars are loaded again.
   */
  sentAt: number;
}

/** The alerts of one run: what its script declares, and what the last tick or bar sent. */
export class ScriptAlerts {
  private sent: ScriptAlert[] = [];
  /** What the bar being run has asked to send: kept once the bar is done, dropped if it stopped. */
  private asked: { sender: Sender; alert: ScriptAlert }[] = [];
  /** Whether the bars being run send: those of a tick or a new bar, not those loaded. */
  private sending = false;
  private readonly senders: Sender[] = [];
  /** The bar being run asked for more than a bar sends: what stops it, caught by the script or not. */
  private flood: Error | null = null;

  /**
   * `before` is when each alert of the run's last setup last sent, in the
   * order declared (`memory`): bars loaded again, for another input or
   * lower bars that changed, do not send once a bar twice for the live bar.
   */
  constructor(
    private readonly scope: Scope,
    private readonly timeOf: (bar: number) => number,
    private readonly before: readonly number[] = [],
  ) {}

  /** When each alert last sent, in the order declared: NaN for one that has not. */
  get memory(): readonly number[] {
    return this.senders.map((sender) => sender.sentAt);
  }

  /** What stops the bar being run, when it asked for more alerts than a bar sends; null: nothing. */
  get over(): Error | null {
    return this.flood;
  }

  /** An alert the script may send, made in its setup. */
  declare(options: AlertOptions = {}): AlertHandle {
    currentScope('alerts');
    const frequency = options.frequency ?? 'bar';
    if (!FREQUENCIES.includes(frequency)) {
      throw new RangeError(`alert: frequency is 'bar', 'close' or 'all', not ${JSON.stringify(frequency)}`);
    }
    const title = typeof options.title === 'string' && options.title !== '' ? options.title.slice(0, MOST_ALERT_TEXT) : undefined;
    const sentAt = this.before[this.senders.length] ?? Number.NaN;
    const sender: Sender = { frequency, sentAt, ...(title === undefined ? {} : { title }) };
    this.senders.push(sender);
    return { send: (message) => this.ask(sender, message) };
  }

  /** What the last `tick`, `next` or `update` sent, in the order sent. */
  get list(): readonly ScriptAlert[] {
    return this.sent;
  }

  /** A `load`, `tick` or `next` begins: what the one before sent is gone. */
  begin(sending: boolean): void {
    this.sent = [];
    this.asked = [];
    this.flood = null;
    this.sending = sending;
  }

  /** The bar being run is done: what it asked for is sent. */
  keep(): void {
    for (const { sender, alert } of this.asked) {
      sender.sentAt = alert.time;
      this.sent.push(alert);
    }
    this.asked = [];
  }

  /** The bar being run stopped: nothing of it is sent. */
  drop(): void {
    this.asked = [];
    this.flood = null;
  }

  private ask(sender: Sender, message: unknown): void {
    if (!this.sending || !this.due(sender)) return;
    if (this.asked.length >= MOST_ALERTS_A_BAR) {
      this.flood ??= new Error(`a bar sends at most ${MOST_ALERTS_A_BAR} alerts`);
      throw this.flood;
    }
    const bar = this.scope.bar;
    const alert: ScriptAlert = {
      bar,
      time: this.timeOf(bar),
      message: String(message).slice(0, MOST_ALERT_TEXT),
      ...(sender.title === undefined ? {} : { title: sender.title }),
    };
    this.asked.push({ sender, alert });
  }

  /** Whether `sender` sends on the bar being run, by its frequency. */
  private due(sender: Sender): boolean {
    if (sender.frequency === 'all') return true;
    if (sender.frequency === 'close') return !this.scope.live;
    // Once a bar: not on a tick after the one that sent, nor twice in one run of the bar.
    return sender.sentAt !== this.timeOf(this.scope.bar) && !this.asked.some((one) => one.sender === sender);
  }
}

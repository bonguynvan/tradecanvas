/**
 * The lines a script writes as it runs, for whoever is writing it.
 *
 * A line is of the bar that said it. The live bar runs again on each tick,
 * so what it said the time before is taken back first: a run holds each
 * bar's lines as its last run said them, never a line a tick. Unlike an
 * alert, the bars loaded speak too, and a bar that threw keeps what it said
 * on the way: that is what the lines are for.
 */

import type { Scope } from './scope.js';

export type LogLevel = 'info' | 'warning' | 'error';

/** What a script writes its lines with (`log` in its setup), on a bar or in the setup itself. */
export interface ScriptLogger {
  /** A line at each level: what is no text is written as one, and a line past 4,096 characters is cut. */
  info(message: string): void;
  warning(message: string): void;
  error(message: string): void;
}

/** A line a script wrote. */
export interface ScriptLog {
  /** The bar that said it, by its index; `SETUP_BAR` for a line of the setup. */
  readonly bar: number;
  /** That bar's time, ms since the epoch; NaN for a line of the setup. */
  readonly time: number;
  readonly level: LogLevel;
  readonly message: string;
}

/** The bar of a line the setup said, before any bar ran. */
export const SETUP_BAR = -1;
/** The lines a run holds: the latest. One that says more lets its oldest go. */
export const MOST_LOGS = 1000;
/** The longest a line may be. */
export const MOST_LOG_TEXT = 4096;
export const LOG_LEVELS: readonly LogLevel[] = ['info', 'warning', 'error'];

/** The lines of one run. */
export class ScriptLogs {
  /** In the order said, so by bar: the setup's first. Those before `first` were let go. */
  private lines: ScriptLog[] = [];
  /** Where the lines held begin: moved on a line at a time, and the lines before it dropped now and then. */
  private first = 0;
  /** Whether the setup is done: a line said before is of no bar. */
  private running = false;
  /** The lines as last read, till one is said or taken back: what was read stays as it was, and reading again copies nothing. */
  private read: readonly ScriptLog[] | null = null;

  readonly logger: ScriptLogger = {
    info: (message) => this.say('info', message),
    warning: (message) => this.say('warning', message),
    error: (message) => this.say('error', message),
  };

  constructor(
    private readonly scope: Scope,
    private readonly timeOf: (bar: number) => number,
  ) {
    // A bar about to run, or to run again, has said nothing yet.
    scope.clearers.push((bar) => this.forget(bar));
  }

  /** The latest lines, oldest first: a list of its own, which nothing run afterwards changes. */
  get list(): readonly ScriptLog[] {
    this.read ??= this.lines.slice(this.first);
    return this.read;
  }

  /** The setup is done: lines from here on are of the bar being run. */
  run(): void {
    this.running = true;
  }

  private say(level: LogLevel, message: unknown): void {
    const bar = this.running ? this.scope.bar : SETUP_BAR;
    const time = this.running ? this.timeOf(bar) : Number.NaN;
    this.lines.push({ bar, time, level, message: String(message).slice(0, MOST_LOG_TEXT) });
    this.read = null;
    // The oldest goes for good as a line comes past the most: a bar that then says less brings none back.
    if (this.lines.length - this.first > MOST_LOGS) this.first++;
    if (this.first >= MOST_LOGS) {
      this.lines.splice(0, this.first);
      this.first = 0;
    }
  }

  /** Take back what `bar` said, and any bar after it. */
  private forget(bar: number): void {
    const lines = this.lines;
    while (lines.length > this.first && lines[lines.length - 1].bar >= bar) {
      lines.pop();
      this.read = null;
    }
  }
}

/**
 * `held` once the bars from `from` on ran again and said `lines`: what a
 * run holds then, for a page that is sent only those bars' lines.
 */
export function logsAfter(held: readonly ScriptLog[], lines: readonly ScriptLog[], from: number): ScriptLog[] {
  // As the run lets them go: each line past the most takes the oldest with it.
  const after = [...held.filter((line) => line.bar < from), ...lines];
  return after.length > MOST_LOGS ? after.slice(-MOST_LOGS) : after;
}

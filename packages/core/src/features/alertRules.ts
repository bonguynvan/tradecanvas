// What an alert asks for, and when it is met: what `AlertManager` keeps and checks.

/**
 * When an alert fires: the value crosses the level (or the other line, with
 * `target`), stays above or below it, or moves `percent` up or down within
 * `bars` bars (`movesUp` / `movesDown`).
 */
export type AlertCondition = 'crossingUp' | 'crossingDown' | 'crossing' | 'greaterThan' | 'lessThan' | 'movesUp' | 'movesDown';

/**
 * How often an alert fires: `'once'` (then it is done), `'everyTime'` its
 * condition comes to hold, `'oncePerBar'` on each bar it holds on, or
 * `'oncePerBarClose'` as each bar it holds on closes.
 */
export type AlertTrigger = 'once' | 'everyTime' | 'oncePerBar' | 'oncePerBarClose';

/** What an alert can add to a level: another line, a drawing, a move, how often, an end. */
export interface AlertOptions {
  /**
   * Compare with this channel instead of the level: the price crossing a
   * moving average (`'<instanceId>:value'`), one indicator line crossing
   * another. Not with `movesUp` / `movesDown`.
   */
  target?: string;
  /**
   * Compare with the lines of this drawing, wherever they are at the bar (a
   * trend line, any line of a channel). With a crossing condition only.
   */
  drawing?: string;
  /** `movesUp` / `movesDown`: the move in percent… */
  percent?: number;
  /**
   * …within this many bars (2–500), counting the forming one; the move is
   * measured on each bar's latest value (its close, for a closed bar).
   */
  bars?: number;
  /** Look only at bars that closed: no firing on a wick that comes back. */
  onBarClose?: boolean;
  /** How often it fires; unset: once. `'oncePerBarClose'` looks only at bars that closed. */
  trigger?: AlertTrigger;
  /** When it stops (ms since the epoch): past it, it is `expired` and fires no more. */
  expiresAt?: number;
  /**
   * On one of an indicator's own conditions (its `alertConditions`): it
   * fires as the condition turns true, and its words are the condition's
   * name. Kept with the alert, so they stay so once the indicator is gone.
   */
  whenTrue?: boolean;
  /** Its label is the name of the line it watches, which may change (its inputs), not one it was given. */
  autoLabel?: boolean;
}

export interface PriceAlert {
  id: string;
  price: number;
  condition: AlertCondition;
  message?: string;
  triggered: boolean;
  repeating: boolean;
  /** Data channel evaluated against `price`. `'price'` (default) or an
   *  indicator line id like `<instanceId>:<key>`. */
  channel: string;
  /** Human label for the source (e.g. "RSI"). Defaults to the price. */
  label?: string;
  /**
   * The drawing whose line(s) the price is checked against (a trend line, a
   * channel). `price` then follows the drawing's first line at the latest bar.
   */
  drawingId?: string;
  /** See {@link AlertOptions}. */
  trigger?: AlertTrigger;
  target?: string;
  percent?: number;
  bars?: number;
  onBarClose?: boolean;
  expiresAt?: number;
  /** What it last fired at: the value it watches, and its bar's time (null where bars have none). */
  fired?: { value: number; time: number | null };
  /** It reached `expiresAt` without being taken down: it fires no more. */
  expired?: boolean;
  /** See {@link AlertOptions}. */
  whenTrue?: boolean;
  autoLabel?: boolean;
}

/** The most bars a move may be measured over. */
export const MAX_ALERT_BARS = 500;
/** The fewest: a move is between two bars at least. */
export const MIN_ALERT_BARS = 2;

export const MOVES: readonly AlertCondition[] = ['movesUp', 'movesDown'];
const TRIGGERS: readonly AlertTrigger[] = ['once', 'everyTime', 'oncePerBar', 'oncePerBarClose'];

/** A plain level on the price: the only alerts with a line of their own on the chart. */
export function isPriceLevelAlert(alert: PriceAlert): boolean {
  return alert.channel === 'price' && !alert.drawingId && !alert.target && !MOVES.includes(alert.condition);
}

/** Whether the level conditions hold going from `prev` to `now` (crossings need `prev`). */
export function levelMet(prev: number | undefined, now: number, level: number, condition: AlertCondition): boolean {
  switch (condition) {
    case 'crossingUp':
      return prev !== undefined && prev < level && now >= level;
    case 'crossingDown':
      return prev !== undefined && prev > level && now <= level;
    case 'crossing':
      return prev !== undefined && ((prev < level && now >= level) || (prev > level && now <= level));
    case 'greaterThan':
      return now > level;
    case 'lessThan':
      return now < level;
    default:
      return false;
  }
}

/** Conditions an alert on a drawing can have: its lines move, so only crossings. */
export const DRAWING_CONDITIONS: readonly AlertCondition[] = ['crossing', 'crossingUp', 'crossingDown'];

export function crossed(before: number, now: number, condition: AlertCondition): boolean {
  const up = before < 0 && now >= 0;
  const down = before > 0 && now <= 0;
  return condition === 'crossingUp' ? up : condition === 'crossingDown' ? down : up || down;
}

/** The options an alert may have, checked: a RangeError says what is wrong. */
export function checkedOptions(condition: AlertCondition, channel: string, options: AlertOptions): AlertOptions {
  const out: AlertOptions = {};
  const move = MOVES.includes(condition);
  if (options.trigger !== undefined) {
    if (!TRIGGERS.includes(options.trigger)) throw new RangeError(`An alert fires ${TRIGGERS.join(', ')}, not "${String(options.trigger)}"`);
    out.trigger = options.trigger;
  }
  if (options.drawing !== undefined) {
    if (!DRAWING_CONDITIONS.includes(condition)) throw new RangeError(`An alert on a drawing takes a crossing condition, not "${condition}"`);
    if (options.target !== undefined || options.whenTrue) throw new RangeError('An alert on a drawing takes no other line');
    out.drawing = options.drawing;
  }
  if (options.target !== undefined) {
    if (move) throw new RangeError('An alert on a move takes no other line');
    if (options.target === channel) throw new RangeError('An alert can’t compare a line with itself');
    out.target = options.target;
  }
  if (move) {
    const { percent, bars } = options;
    if (percent === undefined || !Number.isFinite(percent) || percent <= 0) throw new RangeError('An alert on a move needs a percent above 0');
    if (bars === undefined || !Number.isInteger(bars) || bars < MIN_ALERT_BARS || bars > MAX_ALERT_BARS) {
      throw new RangeError(`An alert on a move needs ${MIN_ALERT_BARS} to ${MAX_ALERT_BARS} bars`);
    }
    out.percent = percent;
    out.bars = bars;
  }
  if (options.onBarClose || options.trigger === 'oncePerBarClose') out.onBarClose = true;
  if (options.expiresAt !== undefined && Number.isFinite(options.expiresAt)) out.expiresAt = options.expiresAt;
  if (options.whenTrue) out.whenTrue = true;
  if (options.autoLabel) out.autoLabel = true;
  return out;
}

/** The options of an alert, stored or not (anything else is left out). */
export function readAlertOptions(raw: Record<string, unknown>): AlertOptions {
  const out: AlertOptions = {};
  if (typeof raw.target === 'string' && raw.target) out.target = raw.target;
  if (typeof raw.drawingId === 'string' && raw.drawingId) out.drawing = raw.drawingId;
  if (TRIGGERS.includes(raw.trigger as AlertTrigger)) out.trigger = raw.trigger as AlertTrigger;
  if (typeof raw.percent === 'number' && Number.isFinite(raw.percent)) out.percent = raw.percent;
  if (typeof raw.bars === 'number' && Number.isInteger(raw.bars)) out.bars = raw.bars;
  if (raw.onBarClose === true) out.onBarClose = true;
  if (typeof raw.expiresAt === 'number' && Number.isFinite(raw.expiresAt)) out.expiresAt = raw.expiresAt;
  if (raw.whenTrue === true) out.whenTrue = true;
  if (raw.autoLabel === true) out.autoLabel = true;
  return out;
}

import { readAlertOptions, type AlertCondition, type AlertFields, type AlertOptions, type AlertTrigger, type PriceAlert } from '@tradecanvas/core';

// An alert as code asks for it (`chart.createAlert`), read into the fields the
// alerts keep, and back.

/** A line an alert watches or compares with: the price, or an indicator's. */
export type AlertLine =
  | 'price'
  | {
      /** The indicator's instance id. */
      indicator: string;
      /** The key of its line (`'signal'`); unset: its first. */
      line?: string;
    };

/** A moment an indicator says: the key of one of its `alertConditions`. */
export interface AlertMomentOf {
  indicator: string;
  condition: string;
}

/** What an alert is asked for with: `chart.createAlert`. */
export interface AlertRequest {
  /** What it watches; unset: the price. A moment an indicator says takes no condition and nothing to compare with. */
  on?: AlertLine | AlertMomentOf;
  /** Default `'crossing'`. */
  condition?: AlertCondition;
  /** The level it is compared with… */
  value?: number;
  /** …or another line, or the lines of a drawing (a trend line, a channel) on the same scale. */
  with?: AlertLine | { drawing: string };
  /** `'movesUp'` and `'movesDown'`: the percent, within how many bars (2 to 500). */
  percent?: number;
  bars?: number;
  /** How often it fires; unset: once. */
  trigger?: AlertTrigger;
  /** Only at bars that closed: with `trigger: 'once'`, the first that meets it. */
  onBarClose?: boolean;
  /** When it stops: ms since the epoch, or a date. Null, or unset: never. */
  expiresAt?: number | Date | null;
  message?: string | null;
  /** What it watches, in words; unset: the indicator's name. */
  label?: string | null;
}

/** An indicator on the chart, as a request is read against it. */
export interface RequestedIndicator {
  name: string;
  /** Its name with its inputs, for its lines. */
  title: string;
  /** Its lines' keys, the first its main one. */
  lines: readonly string[];
  conditions: readonly { key: string; title: string; message?: string }[];
  /** The scale it is on (`'price'`, a pane's id, `'left'`). */
  scale: string;
}

/** What a request is read against. */
export interface RequestContext {
  /** The indicator, or null: no such instance. */
  indicator(instanceId: string): RequestedIndicator | null;
  /** The scale a drawing is on, null for one with no line to cross, undefined for none. */
  drawing(id: string): string | null | undefined;
}

/** The price's own scale. */
export const PRICE_SCALE = 'price';
/** The level a condition's field crosses as it turns true: between its 0 and its 1. */
export const CONDITION_LEVEL = 0.5;

const MOVES: readonly string[] = ['movesUp', 'movesDown'];
const CONDITIONS: readonly string[] = ['crossing', 'crossingUp', 'crossingDown', 'greaterThan', 'lessThan', ...MOVES];

function indicatorOf(id: string, context: RequestContext): RequestedIndicator {
  const found = context.indicator(id);
  if (!found) throw new RangeError(`No indicator '${id}' on the chart`);
  return found;
}

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;

/** What a request says: code with no types may give null for nothing. */
function said<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined && v !== null)) as T;
}

/** A line's channel, its name and the scale it is on. */
function readLine(line: AlertLine, context: RequestContext): { channel: string; label: string | undefined; scale: string } {
  if (line === 'price') return { channel: 'price', label: undefined, scale: PRICE_SCALE };
  if (!isObject(line)) throw new RangeError(`What an alert watches or is compared with is 'price' or an indicator's line, not ${String(line)}`);
  const { title, lines, scale } = indicatorOf(line.indicator, context);
  const key = line.line ?? lines[0] ?? 'value';
  if (line.line !== undefined && lines.length > 0 && !lines.includes(key)) throw new RangeError(`'${line.indicator}' has no line '${key}': it has ${lines.join(', ')}`);
  return { channel: `${line.indicator}:${key}`, label: lines.length > 1 ? `${title} ${key}` : title, scale };
}

function readEnd(expiresAt: AlertRequest['expiresAt']): { expiresAt?: number } {
  if (expiresAt === undefined || expiresAt === null) return {};
  const at = Number(expiresAt);
  if (!Number.isFinite(at)) throw new RangeError('expiresAt is a time: ms since the epoch, or a date');
  return { expiresAt: at };
}

/** What all alerts may have: how often, at closes, an end. */
function readCommon(request: AlertRequest): AlertOptions {
  return {
    ...(request.trigger !== undefined ? { trigger: request.trigger } : {}),
    ...(request.onBarClose ? { onBarClose: true } : {}),
    ...readEnd(request.expiresAt),
  };
}

/** The level, line or drawing it is compared with, or the move it measures. */
function readCompared(request: AlertRequest, scale: string, context: RequestContext): { price: number; options: AlertOptions } {
  const { value, with: other, percent, bars } = request;
  if (MOVES.includes(request.condition ?? '')) {
    if (value !== undefined || other !== undefined) throw new RangeError('An alert on a move takes no value and no other line');
    return { price: Number.NaN, options: { percent, bars } };
  }
  if ((value === undefined) === (other === undefined)) throw new RangeError('An alert is compared with a value, or with a line or a drawing: one of `value` and `with`');
  if (other === undefined) {
    if (!Number.isFinite(value)) throw new RangeError(`An alert's value is a number, not ${String(value)}`);
    return { price: value as number, options: {} };
  }
  if (isObject(other) && 'drawing' in other) {
    const at = context.drawing(other.drawing);
    if (at === undefined) throw new RangeError(`No drawing '${other.drawing}' on the chart`);
    if (at === null) throw new RangeError(`The drawing '${other.drawing}' has no line to cross`);
    if (at !== scale) throw new RangeError(`The drawing '${other.drawing}' is not on the scale of what the alert watches: a drawing in a pane is crossed by an indicator of that pane`);
    return { price: Number.NaN, options: { drawing: other.drawing } };
  }
  return { price: Number.NaN, options: { target: readLine(other, context).channel } };
}

/** A request as the alerts keep it; a RangeError says what is wrong with it. */
export function readAlertRequest(given: AlertRequest, context: RequestContext): AlertFields {
  const request = said(given);
  const { on = 'price', condition = 'crossing' } = request;
  const message = request.message ?? undefined;
  if (!CONDITIONS.includes(condition)) throw new RangeError(`An alert's condition is one of ${CONDITIONS.join(', ')}, not "${String(condition)}"`);
  if (isObject(on) && 'condition' in on) {
    if ('line' in on) throw new RangeError('An alert watches a line or a moment of an indicator, not both');
    const { name, conditions } = indicatorOf(on.indicator, context);
    const said = conditions.find((c) => c.key === on.condition);
    if (!said) throw new RangeError(`'${on.indicator}' says no '${on.condition}': it says ${conditions.map((c) => c.key).join(', ') || 'nothing'}`);
    if (request.value !== undefined || request.with !== undefined || (request.condition !== undefined && request.condition !== 'crossingUp')) {
      throw new RangeError('An alert on a moment an indicator says takes no condition, and nothing to compare with');
    }
    return {
      price: CONDITION_LEVEL,
      condition: 'crossingUp',
      message: message ?? said.message,
      channel: `${on.indicator}:${said.key}`,
      label: request.label ?? `${name}: ${said.title}`,
      options: { ...readCommon(request), whenTrue: true },
    };
  }
  const { channel, label, scale } = readLine(on, context);
  const { price, options } = readCompared(request, scale, context);
  return { price, condition, message, channel, label: request.label ?? label, options: { ...readCommon(request), ...options, ...(request.label === undefined && label !== undefined ? { autoLabel: true } : {}) } };
}

/** A channel as a request names it. */
function lineOf(channel: string): AlertLine {
  const sep = channel.indexOf(':');
  return sep < 0 ? 'price' : { indicator: channel.slice(0, sep), line: channel.slice(sep + 1) };
}

/** The name a line has now; null for one that is not on the chart. */
export function lineName(channel: string, context: RequestContext): string | null {
  const line = lineOf(channel);
  if (line === 'price') return null;
  const found = context.indicator(line.indicator);
  if (!found) return null;
  return found.lines.length > 1 ? `${found.title} ${line.line}` : found.title;
}

/** An alert as it would be asked for. */
function requestOf(alert: PriceAlert): AlertRequest {
  const { trigger, percent, bars, onBarClose, expiresAt } = readAlertOptions(alert as unknown as Record<string, unknown>);
  const on = lineOf(alert.channel);
  const watched = alert.whenTrue && typeof on === 'object' ? { indicator: on.indicator, condition: on.line ?? '' } : on;
  const compared = (): Partial<AlertRequest> => {
    if (alert.whenTrue) return {};
    if (MOVES.includes(alert.condition)) return { percent, bars };
    if (alert.drawingId) return { with: { drawing: alert.drawingId } };
    return alert.target ? { with: lineOf(alert.target) } : { value: alert.price };
  };
  return {
    on: watched,
    ...(alert.whenTrue ? {} : { condition: alert.condition }),
    ...compared(),
    trigger: trigger ?? (alert.repeating ? 'everyTime' : undefined),
    // Said by the trigger itself, which another takes the place of.
    onBarClose: trigger === 'oncePerBarClose' ? undefined : onBarClose,
    expiresAt,
    message: alert.message,
    // The line's name is read anew.
    label: alert.autoLabel ? undefined : alert.label,
  };
}

/**
 * An alert with some of what it was asked for changed: what is given stands
 * (undefined is as it was, null takes back an end, a message or a name),
 * a value over a line or a drawing (and the other way round), a move over
 * either; its name is the new line's when that changes.
 */
export function patchedRequest(alert: PriceAlert, given: AlertRequest): AlertRequest {
  // Undefined is as it was; null takes it back.
  const patch = Object.fromEntries(Object.entries(given).filter(([, v]) => v !== undefined)) as AlertRequest;
  const before = requestOf(alert);
  const { value, with: other, percent, bars, label, ...kept } = before;
  const condition = patch.condition ?? before.condition;
  const move = MOVES.includes(condition ?? '');
  const compared = patch.value !== undefined || patch.with !== undefined;
  const moment = typeof patch.on === 'object' && 'condition' in patch.on;
  return {
    ...kept,
    ...(moment ? { condition: undefined } : {}),
    ...(move || compared || moment ? {} : { value, with: other }),
    ...(move ? { percent, bars } : {}),
    ...(patch.on === undefined ? { label } : {}),
    ...patch,
    ...(move || moment ? {} : { percent: undefined, bars: undefined }),
  };
}

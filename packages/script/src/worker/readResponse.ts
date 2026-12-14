import type {
  IndicatorDrawing,
  IndicatorIntervalRead,
  IndicatorPoint,
  IndicatorTableCell,
  IndicatorValue,
  TimeFrame,
} from '@tradecanvas/commons';
import { timeframeToMs } from '@tradecanvas/commons';
import type { ScriptLimit } from '../limits.js';
import { isSymbolName, MOST_LOWER_READS, MOST_SYMBOL_TEXT, MOST_SYMBOLS } from '../ScriptRun.js';
import type { ScriptError } from '../outputs.js';
import { MOST_ALERT_TIMES, MOST_ALERTS_A_BAR, type ScriptAlert } from '../alerts.js';
import { LOG_LEVELS, MOST_LOG_TEXT, MOST_LOGS, SETUP_BAR, type LogLevel, type ScriptLog } from '../logs.js';
import type { FailedResponse, PatchResponse } from './messages.js';

/**
 * The page's side reads what a worker answers as it reads a descriptor: a
 * worker runs code the page did not write (a script made of a source a
 * viewer imported), and the day what makes it is wrong, that code may
 * answer anything. What no worker of this package sends (a wrong type, a
 * count past what a run keeps, a point of a bar it was not sent) is refused,
 * and the worker with it; free text is cut to a length; a colour that is no
 * colour is left out.
 */

/**
 * The most a worker's run keeps of each, past what `serveScripts` ever sends:
 * 500 labels, lines, boxes and line fills each, 100 polylines of 10,000
 * points, 50 tables of 2,000 cells.
 */
const MOST_POINT_KEYS = 4000;
const MOST_AHEAD = 1000;
const MOST_PALETTE = 65_536;
const MOST_DRAWINGS = 2500;
const MOST_POLYLINE_POINTS = 10_000;
const MOST_ALL_POLYLINE_POINTS = 1_000_000;
const MOST_TRACKS = 100;
const MOST_CELLS = 2000;
const MOST_ALL_CELLS = 100_000;
const MOST_ERRORS = 1000;
/** A new bar's answer holds the alerts of two bars: the one that closed and the new one. */
const MOST_ALERTS = 2 * MOST_ALERTS_A_BAR;
/** The longest interval a worker may name (`'1m'`, `'240m'`). */
const MOST_INTERVAL_TEXT = 12;
/** Free text past this many characters is cut: a label's, a cell's, an error's. */
export const MOST_TEXT = 4096;
/** A colour as a canvas or a style takes one: `#hex`, `rgb(…)`, a name. No quote, colon or `url(`, so it never loads anything. */
const COLOUR = /^[#a-zA-Z0-9(),.%\s/+-]{1,64}$/;
/** The keys a bar's point has (`points.ts`): a plot's, a mark's, a background's, a bar colour's, a condition's, a fill's last bars, and their colours; a mark's words' colour; a fill's gradient, its two values and their colours; a candle's close, open, high and low, and its wick's and border's colours; an arrow's value, its mark up or down and its colour. */
const POINT_KEY = /^(?:(?:p|s|bg|bc|a|f)\d{1,5}c?|s\d{1,5}t|f\d{1,5}g[tb]c?|k\d{1,5}[ohlcwb]?|w\d{1,5}[udc]?)$/;
const LIMITS: readonly ScriptLimit[] = ['loop', 'array', 'time'];

const LABEL_POSITIONS = ['above', 'below', 'left', 'right', 'center'] as const;
const LABEL_STYLES = ['bubble', 'text'] as const;
const ALIGNS = ['left', 'center', 'right'] as const;
const VERTICAL = ['top', 'middle', 'bottom'] as const;
const EXTENDS = ['none', 'left', 'right', 'both'] as const;
const FONTS = ['default', 'monospace'] as const;
const LINE_STYLES = ['solid', 'dashed', 'dotted'] as const;
const TABLE_POSITION = /^(?:top|middle|bottom)-(?:left|center|right)$/;

/** What a worker answered that no worker of this package answers. */
export class WorkerAnswerError extends TypeError {
  constructor(at: string, want: string) {
    super(`not a script worker's answer: ${at} is not ${want}`);
    this.name = 'WorkerAnswerError';
  }
}

type Rec = Record<string, unknown>;

function refuse(at: string, want: string): never {
  throw new WorkerAnswerError(at, want);
}

function record(value: unknown, at: string): Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Rec) : refuse(at, 'an object');
}

/** A list, its holes read as `undefined`: a structured clone keeps them, and `map` would pass them over. */
function list(value: unknown, at: string, most: number): unknown[] {
  return Array.isArray(value) && value.length <= most ? Array.from(value) : refuse(at, `a list of at most ${most}`);
}

function finite(value: unknown, at: string): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : refuse(at, 'a number');
}

function count(value: unknown, at: string, most = Number.MAX_SAFE_INTEGER): number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most ? (value as number) : refuse(at, `a whole number from 0 to ${most}`);
}

/** A symbol's name: no control character, nothing that turns the direction of text. */
function symbolName(value: unknown, at: string): string {
  const name = typeof value === 'string' ? value.trim() : '';
  return isSymbolName(name) ? name : refuse(at, `a symbol: a text of 1 to ${MOST_SYMBOL_TEXT} characters, none of them a control character`);
}

/** A lower interval read: an interval the run can read, and a symbol or none. */
function intervalRead(value: unknown, at: string): IndicatorIntervalRead {
  const from = record(value, at);
  const interval = typeof from.interval === 'string' && from.interval.length <= MOST_INTERVAL_TEXT && timeframeToMs(from.interval as TimeFrame) > 0
    ? (from.interval as TimeFrame)
    : refuse(`${at}.interval`, "an interval: a count and a unit, as '1m'");
  return from.symbol === undefined ? { interval } : { interval, symbol: symbolName(from.symbol, `${at}.symbol`) };
}

function cut(text: string): string {
  return text.length > MOST_TEXT ? text.slice(0, MOST_TEXT) : text;
}

function words(value: unknown, at: string): string {
  return typeof value === 'string' ? cut(value) : refuse(at, 'a text');
}

// What a script gives its drawings is passed on as it gave it: a price that is `na`, a size
// left at NaN, a number where a text goes. Such a field is left out, as the chart would not
// draw it, and the script is not stopped for it.

/** A colour, or undefined for one that is none. */
function colour(value: unknown): string | undefined {
  return typeof value === 'string' && COLOUR.test(value) && !/url\s*\(/i.test(value) ? value : undefined;
}

const num = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
const whole = (value: unknown): number | undefined => (Number.isInteger(value) && (value as number) >= 0 ? (value as number) : undefined);
const flag = (value: unknown): boolean | undefined => (typeof value === 'boolean' ? value : undefined);
const textual = (value: unknown): string | undefined =>
  typeof value === 'string' ? cut(value) : typeof value === 'number' || typeof value === 'boolean' ? String(value) : undefined;
const one = <T extends string>(of: readonly T[]) => (value: unknown): T | undefined => (of.includes(value as T) ? (value as T) : undefined);

/** The fields of `from` that `read` keeps; one it cannot read is left out. */
function some(from: Rec, out: Rec, fields: Record<string, (value: unknown) => unknown>): void {
  for (const [name, read] of Object.entries(fields)) {
    const value = read(from[name]);
    if (value !== undefined) out[name] = value;
  }
}

/** A point of a drawing; null when its bar or price is no number, and the drawing is not drawn. */
function point(value: unknown, at: string): IndicatorPoint | null {
  const p = record(value, at);
  const bar = num(p.bar);
  const price = num(p.value);
  return bar === undefined || price === undefined ? null : { bar, value: price };
}

/** A bar's point: plot keys to numbers, nothing else. `serveScripts` sends only finite numbers. */
function barPoint(value: unknown, at: string): IndicatorValue | null {
  if (value === null) return null;
  const entries = Object.entries(record(value, at));
  if (entries.length > MOST_POINT_KEYS) refuse(at, `a point of at most ${MOST_POINT_KEYS} values`);
  const out: IndicatorValue = {};
  for (const [key, item] of entries) {
    if (!POINT_KEY.test(key)) refuse(`${at}.${key}`, "a plot's key");
    out[key] = finite(item, `${at}.${key}`);
  }
  return out;
}

/** What a patch may still hold of what is counted over all its drawings. */
interface Budget {
  polylinePoints: number;
  cells: number;
}

const LOOK = { color: colour, width: num, lineStyle: one(LINE_STYLES) };

function line(value: unknown, at: string): IndicatorDrawing | null {
  const from = record(value, at);
  const a = point(from.from, `${at}.from`);
  const b = point(from.to, `${at}.to`);
  if (!a || !b) return null;
  const out: Rec = { kind: 'line', from: a, to: b };
  some(from, out, { ...LOOK, extend: one(EXTENDS) });
  return out as unknown as IndicatorDrawing;
}

function cell(value: unknown, at: string): IndicatorTableCell | null {
  const from = record(value, at);
  const column = whole(from.column);
  const row = whole(from.row);
  if (column === undefined || row === undefined || column >= MOST_TRACKS || row >= MOST_TRACKS) return null;
  const out: Rec = { column, row };
  some(from, out, {
    text: textual, color: colour, textColor: colour, size: num, align: one(ALIGNS), verticalAlign: one(VERTICAL),
    font: one(FONTS), bold: flag, italic: flag, width: num, height: num, columnSpan: whole, rowSpan: whole,
  });
  return out as unknown as IndicatorTableCell;
}

/** A drawing, rebuilt field by field: only what a drawing of its kind has; null for one with nothing to draw. */
function drawing(value: unknown, at: string, budget: Budget): IndicatorDrawing | null {
  const from = record(value, at);
  const kind = from.kind;
  const out: Rec = { kind };
  switch (kind) {
    case 'label': {
      const where = point(from.at, `${at}.at`);
      if (!where) return null;
      out.at = where;
      out.text = textual(from.text) ?? '';
      some(from, out, {
        position: one(LABEL_POSITIONS), style: one(LABEL_STYLES), color: colour, textColor: colour, size: num, align: one(ALIGNS),
        font: one(FONTS), bold: flag, italic: flag,
      });
      return out as unknown as IndicatorDrawing;
    }
    case 'line':
      return line(from, at);
    case 'box': {
      const a = point(from.from, `${at}.from`);
      const b = point(from.to, `${at}.to`);
      if (!a || !b) return null;
      out.from = a;
      out.to = b;
      some(from, out, {
        ...LOOK, fill: colour, extend: one(EXTENDS), text: textual, textColor: colour, textSize: num, align: one(ALIGNS), verticalAlign: one(VERTICAL),
        textFont: one(FONTS), textBold: flag, textItalic: flag, textWrap: flag,
      });
      return out as unknown as IndicatorDrawing;
    }
    case 'polyline': {
      const points = list(from.points, `${at}.points`, MOST_POLYLINE_POINTS);
      budget.polylinePoints -= points.length;
      if (budget.polylinePoints < 0) refuse(at, `within ${MOST_ALL_POLYLINE_POINTS} points of polylines in all`);
      out.points = points.map((p, i) => point(p, `${at}.points[${i}]`)).filter((p) => p !== null);
      some(from, out, { ...LOOK, fill: colour, curved: flag, closed: flag });
      return out as unknown as IndicatorDrawing;
    }
    case 'lineFill': {
      const lines = list(from.lines, `${at}.lines`, 2);
      if (lines.length !== 2) refuse(`${at}.lines`, 'two lines');
      const a = line(lines[0], `${at}.lines[0]`);
      const b = line(lines[1], `${at}.lines[1]`);
      const color = colour(from.color);
      if (!a || !b || color === undefined) return null;
      out.lines = [a, b];
      out.color = color;
      return out as unknown as IndicatorDrawing;
    }
    case 'table': {
      if (typeof from.position !== 'string' || !TABLE_POSITION.test(from.position)) refuse(`${at}.position`, 'a table position');
      out.position = from.position;
      out.columns = count(from.columns, `${at}.columns`, MOST_TRACKS);
      out.rows = count(from.rows, `${at}.rows`, MOST_TRACKS);
      const cells = list(from.cells, `${at}.cells`, MOST_CELLS);
      budget.cells -= cells.length;
      if (budget.cells < 0) refuse(at, `within ${MOST_ALL_CELLS} cells of tables in all`);
      out.cells = cells.map((c, i) => cell(c, `${at}.cells[${i}]`)).filter((c) => c !== null);
      some(from, out, { background: colour, frameColor: colour, frameWidth: num, borderColor: colour, borderWidth: num });
      return out as unknown as IndicatorDrawing;
    }
    default:
      return refuse(`${at}.kind`, 'a kind of drawing');
  }
}

function scriptError(value: unknown, at: string): ScriptError {
  const from = record(value, at);
  const out: Rec = { bar: count(from.bar, `${at}.bar`), message: textual(from.message) ?? '' };
  some(from, out, { line: whole, limit: one(LIMITS) });
  return out as unknown as ScriptError;
}

/** An alert the script sent: of a bar the run holds, its words cut. */
function scriptAlert(value: unknown, at: string, bars: number): ScriptAlert {
  const from = record(value, at);
  const title = textual(from.title);
  return {
    bar: count(from.bar, `${at}.bar`, bars - 1),
    time: finite(from.time, `${at}.time`),
    message: textual(from.message) ?? '',
    ...(title === undefined ? {} : { title }),
  };
}

/** The first bar a patch's lines are of: one the run holds, or the setup. */
function firstLogged(value: unknown, at: string, bars: number): number {
  return value === SETUP_BAR ? SETUP_BAR : count(value, at, Math.max(0, bars - 1));
}

/** A line the script wrote: of a bar from `first` on that the run holds, or of its setup when the setup's are sent, its words cut. */
function scriptLog(value: unknown, at: string, first: number, bars: number): ScriptLog {
  const from = record(value, at);
  const ofSetup = first === SETUP_BAR && from.bar === SETUP_BAR;
  const bar = ofSetup ? SETUP_BAR : count(from.bar, `${at}.bar`, bars - 1);
  if (bar < first) refuse(`${at}.bar`, `a bar from ${first} on`);
  const level = LOG_LEVELS.includes(from.level as LogLevel) ? (from.level as LogLevel) : refuse(`${at}.level`, "'info', 'warning' or 'error'");
  return { bar, time: ofSetup ? Number.NaN : finite(from.time, `${at}.time`), level, message: (textual(from.message) ?? '').slice(0, MOST_LOG_TEXT) };
}

/** When each alert last sent: a time, or NaN for none; what is no number is none. */
function alertTimes(value: unknown, at: string): number[] {
  return list(value, at, MOST_ALERT_TIMES).map((time) => (typeof time === 'number' ? time : Number.NaN));
}

/** What the page waits for: the request answered next. */
export interface Awaited {
  run: number;
  seq: number;
  /** The bars the run holds once the request is done: no point is of a bar past them. */
  bars: number;
}

/**
 * `value`, a worker's answer to `awaited`, the request it answers next: a
 * patch of that run or a failure of it, each field read and bounded.
 * Throws a `WorkerAnswerError` for anything else.
 */
export function readRunAnswer(value: unknown, awaited: Awaited): PatchResponse | FailedResponse {
  const from = record(value, 'it');
  if (from.seq !== awaited.seq || from.run !== awaited.run) refuse('it', `the answer to request ${awaited.seq} of run ${awaited.run}`);
  if (from.type === 'failed') return readFailed(from, 'it');
  if (from.type !== 'patch') refuse('it.type', "'patch' or 'failed'");
  const start = count(from.from, 'it.from', awaited.bars);
  const points = list(from.points, 'it.points', awaited.bars - start).map((p, i) => barPoint(p, `it.points[${i}]`));
  const budget: Budget = { polylinePoints: MOST_ALL_POLYLINE_POINTS, cells: MOST_ALL_CELLS };
  const patch: PatchResponse = {
    type: 'patch',
    run: awaited.run,
    seq: awaited.seq,
    from: start,
    points,
    palette: list(from.palette, 'it.palette', MOST_PALETTE).map((c) => colour(c) ?? ''),
    drawings: list(from.drawings, 'it.drawings', MOST_DRAWINGS)
      .map((d, i) => drawing(d, `it.drawings[${i}]`, budget))
      .filter((d) => d !== null),
    errors: list(from.errors, 'it.errors', MOST_ERRORS).map((e, i) => scriptError(e, `it.errors[${i}]`)),
  };
  if (from.ahead !== undefined) patch.ahead = list(from.ahead, 'it.ahead', MOST_AHEAD).map((p, i) => barPoint(p, `it.ahead[${i}]`));
  if (from.alerts !== undefined) patch.alerts = list(from.alerts, 'it.alerts', MOST_ALERTS).map((a, i) => scriptAlert(a, `it.alerts[${i}]`, awaited.bars));
  if (from.alertsSentAt !== undefined) patch.alertsSentAt = alertTimes(from.alertsSentAt, 'it.alertsSentAt');
  if (from.logs !== undefined || from.logsFrom !== undefined) {
    const first = firstLogged(from.logsFrom, 'it.logsFrom', awaited.bars);
    patch.logsFrom = first;
    patch.logs = list(from.logs, 'it.logs', MOST_LOGS).map((l, i) => scriptLog(l, `it.logs[${i}]`, first, awaited.bars));
  }
  if (from.symbols !== undefined) patch.symbols = list(from.symbols, 'it.symbols', MOST_SYMBOLS).map((s, i) => symbolName(s, `it.symbols[${i}]`));
  if (from.intervals !== undefined) patch.intervals = list(from.intervals, 'it.intervals', MOST_LOWER_READS).map((r, i) => intervalRead(r, `it.intervals[${i}]`));
  return patch;
}

/** A failure, its message cut to a length. */
export function readFailed(value: unknown, at: string): FailedResponse {
  const from = record(value, at);
  const out: FailedResponse = {
    type: 'failed',
    run: count(from.run, `${at}.run`),
    seq: count(from.seq, `${at}.seq`),
    message: words(from.message, `${at}.message`),
  };
  if (from.line !== undefined) out.line = count(from.line, `${at}.line`);
  return out;
}

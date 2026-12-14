import type {
  IndicatorAlertCondition,
  IndicatorCandleFields,
  IndicatorDescriptor,
  IndicatorFill,
  IndicatorFillGradient,
  IndicatorInputSpec,
  IndicatorLevelLook,
  IndicatorMarkLength,
  IndicatorPlot,
} from '@tradecanvas/commons';
import { MAX_MARK_CHAR, MAX_MARK_TEXT, isMarkChar } from '../outputs.js';

const PLACEMENTS = ['overlay', 'panel'] as const;
const CANDLE_SHAPES = ['candle', 'bar'] as const;
const PLOT_KINDS = ['line', 'histogram', 'dots', 'step', 'markers', 'background', 'area', 'barColor', 'candles'] as const;
const MARKER_SHAPES = ['dot', 'triangleUp', 'triangleDown', 'arrowUp', 'arrowDown', 'square', 'diamond', 'cross', 'xCross', 'labelUp', 'labelDown'] as const;
const MARKER_POSITIONS = ['value', 'aboveBar', 'belowBar', 'top', 'bottom'] as const;
const INPUT_KINDS = ['int', 'number', 'boolean', 'choice', 'source', 'color', 'text'] as const;
const LINE_STYLES = ['solid', 'dashed', 'dotted'] as const;

/** The most of anything a descriptor lists, and one more than the last place of a colour: past what any script declares. */
const MOST = 1000;

/** Reads a value as its type, or throws a TypeError naming `at`. */
type Read<T> = (value: unknown, at: string) => T;

function refuse(at: string, want: string): never {
  throw new TypeError(`not a script's descriptor: ${at} is not ${want}`);
}

const text: Read<string> = (value, at) => (typeof value === 'string' ? value : refuse(at, 'a text'));
const words: Read<string> = (value, at) => (text(value, at).length <= MAX_MARK_TEXT ? (value as string) : refuse(at, `a text of at most ${MAX_MARK_TEXT} characters`));
const glyph: Read<string> = (value, at) => (isMarkChar(value) ? value : refuse(at, `a text of at most ${MAX_MARK_CHAR}`));
const flag: Read<boolean> = (value, at) => (typeof value === 'boolean' ? value : refuse(at, 'true or false'));
const number: Read<number> = (value, at) => (typeof value === 'number' && Number.isFinite(value) ? value : refuse(at, 'a number'));
const place: Read<number> = (value, at) => (Number.isInteger(value) && (value as number) >= 0 && (value as number) < MOST ? (value as number) : refuse(at, 'a place in a list'));
const param: Read<number | string | boolean> = (value, at) => {
  if (typeof value === 'number' ? Number.isFinite(value) : typeof value === 'string' || typeof value === 'boolean') return value as number | string | boolean;
  return refuse(at, 'a number, a text, true or false');
};
const one = <T extends string>(of: readonly T[]): Read<T> => (value, at) => (of.includes(value as T) ? (value as T) : refuse(at, `one of ${of.join(', ')}`));
const list = <T>(read: Read<T>): Read<T[]> => (value, at) => (Array.isArray(value) && value.length <= MOST ? value.map((item, i) => read(item, `${at}[${i}]`)) : refuse(at, `a list of at most ${MOST}`));

const record: Read<Record<string, unknown>> = (value, at) =>
  (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : refuse(at, 'an object'));

/** Each of an object's own values read; a key named as an object's prototype is a key like another. */
const each = <T>(read: Read<T>): Read<Record<string, T>> => (value, at) => {
  const entries = Object.entries(record(value, at));
  if (entries.length > MOST) refuse(at, `an object of at most ${MOST}`);
  return Object.fromEntries(entries.map(([name, item]) => [name, read(item, `${at}.${name}`)]));
};

/** The fields `fields` names, each read; one left out (or undefined) is left out, unless `needed`. */
function shape<T>(fields: { [K in keyof T]-?: Read<NonNullable<T[K]>> }, needed: readonly (keyof T & string)[]): Read<T> {
  return (value, at) => {
    const from = record(value, at);
    const out: Partial<T> = {};
    for (const name of Object.keys(fields) as (keyof T & string)[]) {
      if (from[name] === undefined && !needed.includes(name)) continue;
      out[name] = fields[name](from[name], `${at}.${name}`);
    }
    return out as T;
  };
}

type ScriptPlot = Pick<IndicatorPlot, 'key' | 'title' | 'color' | 'kind' | 'shape' | 'position' | 'width' | 'paletteBy' | 'textPaletteBy' | 'opacity' | 'char' | 'text' | 'textColor' | 'size' | 'length' | 'candle' | 'candleShape' | 'base' | 'join' | 'trackPrice'>;
type ScriptFill = Pick<IndicatorFill, 'between' | 'color' | 'opacity' | 'paletteBy' | 'gradient' | 'where' | 'acrossGaps'>;
type ScriptDescriptor = Pick<
  IndicatorDescriptor,
  'name' | 'placement' | 'defaultConfig' | 'plots' | 'fills' | 'shortName' | 'levels' | 'levelLooks' | 'inputs' | 'alertConditions' | 'readsExchangeTimeZone' | 'readsInterval' | 'readsSymbol' | 'readsChartColors' | 'readsVisibleRange'
> & { defaultStyle?: { colors?: string[] } };

const plot = shape<ScriptPlot>({
  key: text, title: text, color: place, kind: one(PLOT_KINDS), shape: one(MARKER_SHAPES), position: one(MARKER_POSITIONS), width: number, paletteBy: text, textPaletteBy: text, opacity: number, char: glyph, text: words, textColor: text, size: number, base: number, join: flag, trackPrice: flag,
  candle: shape<IndicatorCandleFields>({ open: text, high: text, low: text, wickColor: text, borderColor: text }, ['open', 'high', 'low']),
  candleShape: one(CANDLE_SHAPES),
  length: shape<IndicatorMarkLength>({ by: text, min: number, max: number }, ['by']),
}, ['key', 'title', 'color']);

const between: Read<readonly [string, string]> = (value, at) => {
  const keys = list(text)(value, at);
  return keys.length === 2 ? [keys[0], keys[1]] : refuse(at, 'two plots');
};

const choice: Read<string | number | { value: string | number; label: string }> = (value, at) => {
  if (typeof value === 'string' || typeof value === 'number') return value;
  const option = record(value, at);
  const own = option.value;
  if (typeof own !== 'string' && typeof own !== 'number') return refuse(`${at}.value`, 'a text or a number');
  return { value: own, label: text(option.label, `${at}.label`) };
};

const input = shape<IndicatorInputSpec>({
  kind: one(INPUT_KINDS), label: text, min: number, max: number, step: number, options: list(choice), source: flag,
}, []);

const descriptor = shape<ScriptDescriptor>({
  name: text,
  placement: one(PLACEMENTS),
  defaultConfig: each(param),
  plots: list(plot),
  fills: list(shape<ScriptFill>({
    between, color: place, opacity: number, paletteBy: text, where: text, acrossGaps: flag,
    gradient: shape<IndicatorFillGradient>({ top: text, bottom: text, topColor: text, bottomColor: text }, ['top', 'bottom', 'topColor', 'bottomColor']),
  }, ['between', 'color'])),
  shortName: text,
  levels: list(number),
  levelLooks: list(shape<IndicatorLevelLook>({ price: number, color: text, lineStyle: one(LINE_STYLES), width: number, title: text }, ['price'])),
  inputs: each(input),
  defaultStyle: shape<{ colors?: string[] }>({ colors: list(text) }, []),
  alertConditions: list(shape<IndicatorAlertCondition>({ key: text, title: text, message: text }, ['key', 'title'])),
  readsExchangeTimeZone: flag,
  readsInterval: flag,
  readsSymbol: flag,
  readsChartColors: flag,
  readsVisibleRange: flag,
}, ['name', 'placement', 'defaultConfig', 'plots']);

/**
 * `value`, from a worker or a storage, as the descriptor of a script under
 * the id `id`: only what a script's descriptor has, each of its own type.
 * Throws a TypeError saying what is not.
 */
export function readDescriptor(value: unknown, id: string): IndicatorDescriptor {
  const read = descriptor(value, 'it');
  read.plots?.forEach((plot, i) => {
    // Candles without the fields of their open, high and low would draw nothing.
    if (plot.kind === 'candles' && !plot.candle) refuse(`it.plots[${i}].candle`, 'the fields of its open, high and low');
  });
  const keys = new Set(read.plots?.map((plot) => plot.key));
  read.fills?.forEach((fill, i) => {
    if (!fill.between.every((key) => keys.has(key))) refuse(`it.fills[${i}].between`, 'two of its plots');
  });
  return { id, ...read };
}

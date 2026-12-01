import type {
  IndicatorDescriptor,
  IndicatorInputSpec,
  IndicatorPlot,
  IndicatorPlotStyle,
  ResolvedIndicatorStyle,
} from '@tradecanvas/commons';
import { copyPlots, isSeriesPalette, paletteFrom } from './palette.js';
import { themedKeys, type ThemeLook } from './themeStyle.js';

/** The widths an instance draws with where neither a look, a viewer's default nor a viewer says. */
export const DEFAULT_LINE_WIDTHS: readonly number[] = [1.5];
/** The opacity an instance draws with where none of them says. */
export const DEFAULT_OPACITY = 1;

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The value of a parameter. */
type ParamValue = number | string | boolean;

/**
 * Where each line of an indicator is in the plugin that takes its place, by
 * key: the key it has there, or null for one that is gone. A field neither
 * lists keeps its key.
 */
export type LineHeirs = ReadonlyMap<string, string | null>;

/** A line, a mark or a condition of an indicator, as it is told from the others. */
interface Named {
  key: string;
  title?: string;
  group: string;
}

/** What a plot is drawn as: a line, an area or columns are one group, so that one can become another. */
function groupOf(plot: IndicatorPlot): string {
  return plot.kind === 'markers' || plot.kind === 'background' || plot.kind === 'barColor' ? plot.kind : 'value';
}

function namedOf(descriptor: IndicatorDescriptor): Named[] {
  return [
    ...(descriptor.plots ?? []).map((plot) => ({ key: plot.key, title: plot.title, group: groupOf(plot) })),
    ...(descriptor.alertConditions ?? []).map(({ key, title }) => ({ key, title, group: 'condition' })),
  ];
}

/**
 * The lines, marks and conditions of `was` in `now`: the one with the same
 * key and name, else with the same name (a line added before it moved its
 * key), else with the same key (renamed); else gone. Null when one of the
 * two lists none: every key then stays as it is.
 */
export function lineHeirs(was: IndicatorDescriptor, now: IndicatorDescriptor): LineHeirs {
  const heirs = new Map<string, string | null>();
  if (!was.plots || !now.plots) return heirs;
  const free = namedOf(now);
  let left = namedOf(was);
  const match = (alike: (old: Named, next: Named) => boolean) => {
    left = left.filter((old) => {
      const at = free.findIndex((next) => next.group === old.group && alike(old, next));
      if (at < 0) return true;
      heirs.set(old.key, free[at].key);
      free.splice(at, 1);
      return false;
    });
  };
  match((old, next) => old.key === next.key && old.title === next.title);
  match((old, next) => old.title !== undefined && old.title === next.title);
  match((old, next) => old.key === next.key);
  for (const old of left) heirs.set(old.key, null);
  return heirs;
}

/** Where `key` is now: itself when nothing says otherwise, null when it is gone. */
export function heirOf(heirs: LineHeirs, key: string): string | null {
  const to = heirs.get(key);
  return to === undefined ? key : to;
}

/** The keys that are gone. */
export function lostLines(heirs: LineHeirs): string[] {
  return [...heirs].filter(([, to]) => to === null).map(([key]) => key);
}

/** Whether an input takes `value`: of its default's type, within its bounds, one of its choices. */
function accepts(value: unknown, start: unknown, spec: IndicatorInputSpec | undefined): value is ParamValue {
  if (start !== undefined ? typeof value !== typeof start : !['number', 'string', 'boolean'].includes(typeof value)) return false;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < (spec?.min ?? -Infinity) || value > (spec?.max ?? Infinity)) return false;
    if (spec?.kind === 'int' && !Number.isInteger(value)) return false;
  }
  return !spec?.options || spec.options.some((option) => (typeof option === 'object' ? option.value : option) === value);
}

/** Those of `params` the indicator has an input for and that input takes. */
export function fittingParams(descriptor: IndicatorDescriptor, params: Readonly<Record<string, unknown>>): Record<string, ParamValue> {
  const { defaultConfig, inputs = {} } = descriptor;
  const own = (of: object, name: string) => Object.prototype.hasOwnProperty.call(of, name);
  return Object.fromEntries(
    Object.entries(params).filter(([name, value]) => (own(defaultConfig, name) || own(inputs, name)) && accepts(value, defaultConfig[name], inputs[name])),
  ) as Record<string, ParamValue>;
}

/**
 * The inputs of an instance of `was` as an instance of `now`: what was set
 * stays where `now` takes it; the rest, and what was left where `was`
 * started it, starts where `now` starts it.
 */
export function keptParams(was: IndicatorDescriptor, now: IndicatorDescriptor, params: Readonly<Record<string, unknown>>): Record<string, ParamValue> {
  const set = Object.fromEntries(Object.entries(params).filter(([name, value]) => value !== was.defaultConfig[name]));
  return { ...(now.defaultConfig as Record<string, ParamValue>), ...fittingParams(now, set) };
}

/** Each place in `style.colors` a descriptor draws something in, by what it draws there. */
function colorPlaces(descriptor: IndicatorDescriptor, nameOf: (key: string) => string | null): Map<string, number> {
  const places = new Map<string, number>();
  for (const plot of descriptor.plots ?? []) {
    const name = nameOf(plot.key);
    if (name === null) continue;
    places.set(`plot ${name}`, plot.color);
    if (plot.downColor !== undefined) places.set(`down ${name}`, plot.downColor);
  }
  for (const fill of descriptor.fills ?? []) {
    const [a, b] = fill.between.map(nameOf);
    if (a !== null && b !== null) places.set(`fill ${a} ${b}`, fill.color);
  }
  return places;
}

/** What a replaced instance's style is made of. */
export interface StyleBefore {
  style: ResolvedIndicatorStyle;
  /** What of it came from the old descriptor's look. */
  taken: ThemeLook | undefined;
}

/** The style of a replaced instance, and what of it comes from the new descriptor's look. */
export interface StyleAfter {
  style: ResolvedIndicatorStyle;
  taken: ThemeLook | undefined;
}

/** The colours a viewer chose, each on the line it was chosen for, over the colours the new look starts with. */
function chosenColors(before: StyleBefore, was: IndicatorDescriptor, now: IndicatorDescriptor, heirs: LineHeirs, look: ThemeLook): string[] {
  const { style, taken } = before;
  const colors = [...(look.colors ?? style.colors)];
  const to = colorPlaces(now, (key) => key);
  for (const [name, place] of colorPlaces(was, (key) => heirOf(heirs, key))) {
    const color = style.colors[place] ?? style.colors[0];
    const at = to.get(name);
    if (at !== undefined && color !== taken?.colors?.[place]) colors[at] = color;
  }
  // A place past the ones chosen and the look's has none of its own: the first colour.
  for (let i = 0; i < colors.length; i++) colors[i] ??= colors[0] ?? style.colors[0];
  return colors;
}

/**
 * The style of an instance of `was` as an instance of `now`: what the old
 * look gave follows the new one (`look`); what a viewer chose stays, on the
 * lines it was chosen for.
 */
export function keptStyle(before: StyleBefore, was: IndicatorDescriptor, now: IndicatorDescriptor, heirs: LineHeirs, look: ThemeLook): StyleAfter {
  const { style, taken } = before;
  const themed = new Set(themedKeys(style, taken));
  const palette = isSeriesPalette(style.colors);
  const follows = themed.has('colors') || palette;
  const taking: ThemeLook = {};
  let colors: string[];
  if (follows && look.colors) {
    taking.colors = [...look.colors];
    colors = [...look.colors];
  } else if (follows) {
    colors = palette ? [...style.colors] : paletteFrom(0);
  } else {
    colors = chosenColors(before, was, now, heirs, look);
  }
  let lineWidths: readonly number[] = style.lineWidths;
  let { opacity } = style;
  // Nobody chose it: the old look's, or the chart's own.
  if (themed.has('lineWidths') || (!taken?.lineWidths && same(lineWidths, DEFAULT_LINE_WIDTHS))) {
    if (look.lineWidths) taking.lineWidths = [...look.lineWidths];
    lineWidths = look.lineWidths ?? DEFAULT_LINE_WIDTHS;
  }
  if (themed.has('opacity') || (taken?.opacity === undefined && opacity === DEFAULT_OPACITY)) {
    if (look.opacity !== undefined) taking.opacity = look.opacity;
    opacity = look.opacity ?? DEFAULT_OPACITY;
  }
  const plots = keptPlots(style.plots, heirs);
  return {
    style: { colors, lineWidths: [...lineWidths], opacity, ...(plots ? { plots } : {}) },
    taken: Object.keys(taking).length > 0 ? taking : undefined,
  };
}

/** Each line's own style (hidden, its dash) on the line it is now. */
function keptPlots(plots: Record<string, IndicatorPlotStyle> | undefined, heirs: LineHeirs): Record<string, IndicatorPlotStyle> | undefined {
  if (!plots) return undefined;
  const kept = Object.entries(copyPlots(plots)).flatMap(([key, plot]) => {
    const to = heirOf(heirs, key);
    return to === null ? [] : [[to, plot] as const];
  });
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
}

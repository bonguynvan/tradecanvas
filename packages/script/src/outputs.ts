import type { IndicatorCandleShape, IndicatorDrawing, IndicatorMarkerShape, LineStyle } from '@tradecanvas/commons';
import type { ScriptDrawings } from './drawings.js';
import type { ScriptLimit } from './limits.js';
import { colorColumn, flagColumn, floatColumn, type Column } from './Column.js';
import type {
  ArrowHandle,
  ArrowOptions,
  BarColorHandle,
  BarColorOptions,
  AlertConditionHandle,
  AlertConditionOptions,
  BackgroundHandle,
  BackgroundOptions,
  CandleHandle,
  CandleOptions,
  FillHandle,
  FillOptions,
  HlineOptions,
  PlotHandle,
  PlotOptions,
  ScriptPlotKind,
  ShapeHandle,
  ShapeOptions,
  ShapePosition,
  ShiftOptions,
} from './defineScript.js';
import type { Scope } from './scope.js';

/** Where a declaration's bars are drawn, as checked: `offset` only when it is not 0. */
export interface ShiftDeclaration {
  readonly offset?: number;
  readonly last?: number;
}

export interface PlotDeclaration extends ShiftDeclaration {
  readonly title: string;
  readonly kind: ScriptPlotKind;
  readonly color?: string;
  readonly width?: number;
  readonly base?: number;
  readonly join?: true;
  readonly trackPrice?: true;
}

export interface ShapeDeclaration extends ShiftDeclaration {
  readonly title: string;
  readonly shape: IndicatorMarkerShape;
  readonly position: ShapePosition;
  readonly color?: string;
  readonly char?: string;
  readonly text?: string;
  readonly textColor?: string;
  readonly size?: number;
}

export interface ArrowDeclaration extends ShiftDeclaration {
  readonly title: string;
  readonly upColor?: string;
  readonly downColor?: string;
  readonly minLength?: number;
  readonly maxLength?: number;
}

export interface CandleDeclaration extends ShiftDeclaration {
  readonly title: string;
  readonly color?: string;
  /** `'bar'` for OHLC bars; left out for candles. */
  readonly shape?: IndicatorCandleShape;
}

export interface LevelDeclaration {
  readonly price: number;
  readonly color?: string;
  readonly lineStyle?: LineStyle;
  readonly width?: number;
  readonly title?: string;
}

export interface FillDeclaration {
  /** The two plots it shades between, by their place among the plots. */
  readonly between: readonly [number, number];
  readonly color?: string;
  /** Shaded on the last so many bars only. */
  readonly last?: number;
  readonly acrossGaps?: true;
}

export interface BackgroundDeclaration extends ShiftDeclaration {
  readonly title: string;
}

export interface AlertConditionDeclaration {
  readonly title: string;
  readonly message?: string;
}

/** What a script draws, known once its setup has run. */
export interface ScriptDeclarations {
  readonly overlay: boolean;
  readonly plots: readonly PlotDeclaration[];
  readonly shapes: readonly ShapeDeclaration[];
  readonly arrows: readonly ArrowDeclaration[];
  readonly candles: readonly CandleDeclaration[];
  readonly levels: readonly LevelDeclaration[];
  readonly fills: readonly FillDeclaration[];
  readonly backgrounds: readonly BackgroundDeclaration[];
  /** How many `barcolor()` the script asked for. */
  readonly barColors: number;
  /** Which bars each `barcolor()` paints: its offset and its last bars. */
  readonly barColorShifts: readonly ShiftDeclaration[];
  readonly alertConditions: readonly AlertConditionDeclaration[];
}

/** A colour a bar, by its place in the output's `palette` plus one: 0 for none. */
export type BarColors = Uint16Array;

/** A plot's values, a bar each, and the colour each bar was given. */
export interface PlotOutput extends PlotDeclaration {
  readonly values: Float64Array;
  /** Each bar's colour: 0 for the plot's own. */
  readonly colors: BarColors;
}

export interface ShapeOutput extends ShapeDeclaration {
  /** 1 on the bars it marks. */
  readonly on: Uint8Array;
  /** The price each bar's mark stands at: only for marks at their value (`position: 'value'`). */
  readonly values?: Float64Array;
  /** Each bar's colour: 0 for the mark's own. */
  readonly colors: BarColors;
  /** The colour of each bar's words: 0 for the mark's text colour. */
  readonly textColors: BarColors;
}

/** An arrow a bar, by its value: NaN where a bar has none. */
export interface ArrowOutput extends ArrowDeclaration {
  /** Over 0 for an arrow up, under 0 for one down; 0 and NaN for none. */
  readonly values: Float64Array;
  /** Each bar's colour: 0 for its side's own. */
  readonly colors: BarColors;
}

/** A candle a bar: NaN in any of the four where a bar has none. */
export interface CandleOutput extends CandleDeclaration {
  readonly open: Float64Array;
  readonly high: Float64Array;
  readonly low: Float64Array;
  readonly close: Float64Array;
  /** Each bar's colour: 0 for the candles' own. */
  readonly colors: BarColors;
  /** Each bar's wick's colour, 0 for the body's: left out until a bar has one. */
  readonly wickColors?: BarColors;
  /** Each bar's border's colour, 0 for none: left out until a bar has one. */
  readonly borderColors?: BarColors;
}

/** The gradient a fill's bars asked for: NaN and 0 on a bar that asked for none. */
export interface FillGradientOutput {
  /** The value each bar's first colour is at. */
  readonly top: Float64Array;
  /** The value each bar's second colour is at. */
  readonly bottom: Float64Array;
  readonly topColors: BarColors;
  readonly bottomColors: BarColors;
}

export interface FillOutput extends FillDeclaration {
  /** Each bar's colour: 0 for the fill's own. */
  readonly colors: BarColors;
  /** Left out until a bar asks for one. */
  readonly gradient?: FillGradientOutput;
}

export interface BackgroundOutput extends BackgroundDeclaration {
  /** Each bar's colour: 0 for no background there. */
  readonly colors: BarColors;
}

export interface AlertConditionOutput extends AlertConditionDeclaration {
  /** 1 on the bars it holds. */
  readonly on: Uint8Array;
}

export interface ScriptError {
  /** The bar it stopped at. */
  readonly bar: number;
  readonly message: string;
  /** The line of its source it stopped on, for a script made of one that says so (`errorAtLine`). */
  readonly line?: number;
  /** The limit it went past, when that is why it stopped. */
  readonly limit?: ScriptLimit;
}

/** What a run has drawn so far, a value a bar, without copying. */
export interface ScriptOutput {
  readonly length: number;
  readonly plots: readonly PlotOutput[];
  readonly shapes: readonly ShapeOutput[];
  readonly arrows: readonly ArrowOutput[];
  readonly candles: readonly CandleOutput[];
  readonly levels: readonly LevelDeclaration[];
  readonly fills: readonly FillOutput[];
  readonly backgrounds: readonly BackgroundOutput[];
  /** Each `barcolor()`'s colour a bar: 0 for the chart's own. */
  readonly barColors: readonly BarColors[];
  /** Which bars each paints: its offset and its last bars. */
  readonly barColorShifts: readonly ShiftDeclaration[];
  readonly alertConditions: readonly AlertConditionOutput[];
  /** The colours bars were given, each once. */
  readonly palette: readonly string[];
  /** The labels, lines, boxes and tables it keeps, in the order made. */
  readonly drawings: readonly IndicatorDrawing[];
  readonly errors: readonly ScriptError[];
}

/** The most colours a script's bars take: each bar keeps its colour's place in 16 bits, 0 for none. */
const MAX_COLORS = 65535;

/** The furthest a plot is drawn from the bar it is set on. */
const MAX_OFFSET = 500;

/** The longest a mark's words may be: drawn by each mark, every frame. */
export const MAX_MARK_TEXT = 1000;
/**
 * The most units of a mark's character: one a reader sees as one may be
 * several (a letter with its accents, a sign joined of others).
 */
export const MAX_MARK_CHAR = 32;
/** Whether `value` can be a mark's character: a text, and a short one. */
export const isMarkChar = (value: unknown): value is string => typeof value === 'string' && value.length <= MAX_MARK_CHAR;

/** A length in pixels a script may ask for: a number above 0. How far it is drawn is the chart's to say. */
const isLength = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

/** A declaration's offset and last bars, checked; those that say nothing are left out. */
function shiftOf(what: string, { offset, last }: ShiftOptions): ShiftDeclaration {
  if (offset !== undefined && !(Number.isInteger(offset) && Math.abs(offset) <= MAX_OFFSET)) {
    throw new RangeError(`${what}: offset is a whole number of bars, at most ${MAX_OFFSET} either way, not ${offset}`);
  }
  if (last !== undefined && !(Number.isInteger(last) && last >= 0)) throw new RangeError(`${what}: last is a whole number of bars, not ${last}`);
  return { ...(offset ? { offset } : {}), ...(last !== undefined ? { last } : {}) };
}

interface PlotSlot {
  declaration: PlotDeclaration;
  values: Column<Float64Array>;
  colors: Column<Uint16Array>;
}

interface ShapeSlot {
  declaration: ShapeDeclaration;
  on: Column<Uint8Array>;
  /** For marks at their value: the price of each. */
  values?: Column<Float64Array>;
  colors: Column<Uint16Array>;
  textColors: Column<Uint16Array>;
}

interface ArrowSlot {
  declaration: ArrowDeclaration;
  values: Column<Float64Array>;
  colors: Column<Uint16Array>;
}

interface CandleSlot {
  declaration: CandleDeclaration;
  prices: readonly [Column<Float64Array>, Column<Float64Array>, Column<Float64Array>, Column<Float64Array>];
  colors: Column<Uint16Array>;
  /** Made when a bar first has a wick or a border in a colour of its own. */
  wickColors?: Column<Uint16Array>;
  borderColors?: Column<Uint16Array>;
}

interface ColorSlot<D> {
  declaration: D;
  colors: Column<Uint16Array>;
}

/** A fill's gradient, a bar each: made when a bar first asks for one. */
interface GradientSlot {
  top: Column<Float64Array>;
  bottom: Column<Float64Array>;
  topColors: Column<Uint16Array>;
  bottomColors: Column<Uint16Array>;
}

interface FillSlot extends ColorSlot<FillDeclaration> {
  gradient?: GradientSlot;
}

/** A bar's gradient taken away. */
function clearGradient(gradient: GradientSlot, bar: number): void {
  gradient.top.set(bar, Number.NaN);
  gradient.bottom.set(bar, Number.NaN);
  gradient.topColors.set(bar, 0);
  gradient.bottomColors.set(bar, 0);
}

/** The plots, marks, fills, backgrounds and levels a script declares, and what its bars set in them. */
export class Outputs {
  private readonly plots: PlotSlot[] = [];
  private readonly handles = new Map<PlotHandle, number>();
  private readonly shapes: ShapeSlot[] = [];
  private readonly arrowSlots: ArrowSlot[] = [];
  private readonly candleSlots: CandleSlot[] = [];
  private readonly fills: FillSlot[] = [];
  private readonly backgrounds: ColorSlot<BackgroundDeclaration>[] = [];
  private readonly conditions: { declaration: AlertConditionDeclaration; on: Column<Uint8Array> }[] = [];
  private readonly barColorSlots: ColorSlot<ShiftDeclaration>[] = [];
  private readonly levels: LevelDeclaration[] = [];
  private readonly drawingLists: ScriptDrawings[] = [];
  private readonly palette: string[] = [];
  private readonly paletteIndex = new Map<string, number>();
  private open = true;

  constructor(private readonly scope: Scope) {
    scope.clearers.push((bar) => {
      for (const plot of this.plots) {
        plot.values.set(bar, Number.NaN);
        plot.colors.set(bar, 0);
      }
      for (const shape of this.shapes) {
        shape.on.set(bar, 0);
        shape.values?.set(bar, Number.NaN);
        shape.colors.set(bar, 0);
        shape.textColors.set(bar, 0);
      }
      for (const arrow of this.arrowSlots) {
        arrow.values.set(bar, Number.NaN);
        arrow.colors.set(bar, 0);
      }
      for (const candle of this.candleSlots) {
        for (const price of candle.prices) price.set(bar, Number.NaN);
        candle.colors.set(bar, 0);
        candle.wickColors?.set(bar, 0);
        candle.borderColors?.set(bar, 0);
      }
      for (const fill of this.fills) {
        fill.colors.set(bar, 0);
        if (fill.gradient) clearGradient(fill.gradient, bar);
      }
      for (const background of this.backgrounds) background.colors.set(bar, 0);
      for (const condition of this.conditions) condition.on.set(bar, 0);
      for (const painted of this.barColorSlots) painted.colors.set(bar, 0);
    });
  }

  /** No more plots, marks or levels: the setup is over. */
  close(): void {
    this.open = false;
  }

  private declaring(what: string): void {
    if (!this.open) throw new Error(`${what} is declared in the script's setup, not on a bar`);
  }

  /** A colour's place in the palette plus one. */
  private colorIndex(color: string): number {
    let index = this.paletteIndex.get(color);
    if (index === undefined) {
      if (this.palette.length >= MAX_COLORS) throw new Error(`a script gives its bars at most ${MAX_COLORS} colours`);
      this.palette.push(color);
      index = this.palette.length;
      this.paletteIndex.set(color, index);
    }
    return index;
  }

  plot(title: string, options: PlotOptions = {}): PlotHandle {
    this.declaring('plot');
    if (options.base !== undefined && !(typeof options.base === 'number' && Number.isFinite(options.base))) throw new RangeError('plot: its base is a number');
    const slot: PlotSlot = {
      declaration: {
        title,
        kind: options.kind ?? 'line',
        ...(options.color ? { color: options.color } : {}),
        ...(options.width ? { width: options.width } : {}),
        ...(options.base !== undefined ? { base: options.base } : {}),
        ...(options.join ? { join: true } : {}),
        ...(options.trackPrice ? { trackPrice: true } : {}),
        ...shiftOf('plot', options),
      },
      values: floatColumn(),
      colors: colorColumn(),
    };
    this.plots.push(slot);
    const handle: PlotHandle = {
      set: (value, color) => {
        slot.values.set(this.scope.bar, Number.isFinite(value) ? value : Number.NaN);
        if (color !== undefined) slot.colors.set(this.scope.bar, this.colorIndex(color));
        return value;
      },
    };
    this.handles.set(handle, this.plots.length - 1);
    return handle;
  }

  shape(title: string, options: ShapeOptions = {}): ShapeHandle {
    this.declaring('shape');
    if (options.text && options.text.length > MAX_MARK_TEXT) throw new RangeError(`shape: its text is at most ${MAX_MARK_TEXT} characters`);
    if (options.size !== undefined && !isLength(options.size)) throw new RangeError('shape: its size is a number of pixels above 0');
    if (options.char !== undefined && !isMarkChar(options.char)) throw new RangeError(`shape: its char is one character, a text of at most ${MAX_MARK_CHAR}`);
    const slot: ShapeSlot = {
      declaration: {
        title,
        shape: options.shape ?? 'triangleUp',
        position: options.position ?? 'belowBar',
        ...(options.color ? { color: options.color } : {}),
        // A blank is no character: the shape is drawn.
        ...(options.char?.trim() ? { char: options.char } : {}),
        ...(options.text ? { text: options.text } : {}),
        ...(options.textColor ? { textColor: options.textColor } : {}),
        ...(options.size !== undefined ? { size: options.size } : {}),
        ...shiftOf('shape', options),
      },
      on: flagColumn(),
      ...(options.position === 'value' ? { values: floatColumn() } : {}),
      colors: colorColumn(),
      textColors: colorColumn(),
    };
    this.shapes.push(slot);
    return {
      set: (on, color, textColor, price) => {
        // A mark at its value with no value has nowhere to stand.
        const marked = on && (!slot.values || Number.isFinite(price));
        slot.on.set(this.scope.bar, marked ? 1 : 0);
        slot.values?.set(this.scope.bar, price ?? Number.NaN);
        slot.colors.set(this.scope.bar, marked && color !== undefined ? this.colorIndex(color) : 0);
        // A shape with no words has none to colour: its bars keep no colour for them.
        slot.textColors.set(this.scope.bar, marked && textColor !== undefined && options.text ? this.colorIndex(textColor) : 0);
        return marked;
      },
    };
  }

  arrows(title: string, options: ArrowOptions = {}): ArrowHandle {
    this.declaring('arrows');
    const { minLength, maxLength } = options;
    if (minLength !== undefined && !isLength(minLength)) throw new RangeError('arrows: its minLength is a number of pixels above 0');
    if (maxLength !== undefined && !isLength(maxLength)) throw new RangeError('arrows: its maxLength is a number of pixels above 0');
    if (minLength !== undefined && maxLength !== undefined && maxLength < minLength) throw new RangeError('arrows: its maxLength is no less than its minLength');
    const slot: ArrowSlot = {
      declaration: {
        title,
        ...(options.upColor ? { upColor: options.upColor } : {}),
        ...(options.downColor ? { downColor: options.downColor } : {}),
        ...(minLength !== undefined ? { minLength } : {}),
        ...(maxLength !== undefined ? { maxLength } : {}),
        ...shiftOf('arrows', options),
      },
      values: floatColumn(),
      colors: colorColumn(),
    };
    this.arrowSlots.push(slot);
    return {
      set: (value, color) => {
        // A bar at 0 has no arrow, and so no colour to keep.
        const drawn = Number.isFinite(value) && value !== 0;
        slot.values.set(this.scope.bar, Number.isFinite(value) ? value : Number.NaN);
        slot.colors.set(this.scope.bar, drawn && color !== undefined ? this.colorIndex(color) : 0);
        return value;
      },
    };
  }

  candles(title: string, options: CandleOptions = {}): CandleHandle {
    this.declaring('candles');
    if (options.shape !== undefined && options.shape !== 'candle' && options.shape !== 'bar') throw new RangeError("candles: its shape is 'candle' or 'bar'");
    const slot: CandleSlot = {
      declaration: { title, ...(options.color ? { color: options.color } : {}), ...(options.shape === 'bar' ? { shape: 'bar' } : {}), ...shiftOf('candles', options) },
      prices: [floatColumn(), floatColumn(), floatColumn(), floatColumn()],
      colors: colorColumn(),
    };
    this.candleSlots.push(slot);
    return {
      set: (open, high, low, close, color, wickColor, borderColor) => {
        const values = [open, high, low, close];
        // A candle is all four or none: one missing leaves the bar without it.
        const whole = values.every(Number.isFinite);
        slot.prices.forEach((price, i) => price.set(this.scope.bar, whole ? values[i] : Number.NaN));
        slot.colors.set(this.scope.bar, whole && color !== undefined ? this.colorIndex(color) : 0);
        // An OHLC bar has no wick or border apart from itself.
        if (options.shape === 'bar') return;
        const wick = whole ? wickColor ?? options.wickColor : undefined;
        const border = whole ? borderColor ?? options.borderColor : undefined;
        if (wick !== undefined) slot.wickColors ??= colorColumn();
        if (border !== undefined) slot.borderColors ??= colorColumn();
        slot.wickColors?.set(this.scope.bar, wick === undefined ? 0 : this.colorIndex(wick));
        slot.borderColors?.set(this.scope.bar, border === undefined ? 0 : this.colorIndex(border));
      },
    };
  }

  fill(a: PlotHandle, b: PlotHandle, options: FillOptions = {}): FillHandle {
    this.declaring('fill');
    const first = this.handles.get(a);
    const second = this.handles.get(b);
    if (first === undefined || second === undefined) throw new Error('fill is between two plots of the same script');
    const slot: FillSlot = {
      declaration: {
        between: [first, second],
        ...(options.color ? { color: options.color } : {}),
        ...shiftOf('fill', { last: options.last }),
        ...(options.acrossGaps ? { acrossGaps: true } : {}),
      },
      colors: colorColumn(),
    };
    this.fills.push(slot);
    return {
      set: (color) => {
        slot.colors.set(this.scope.bar, color === undefined ? 0 : this.colorIndex(color));
      },
      gradient: (top, bottom, topColor, bottomColor) => {
        const gradient = (slot.gradient ??= { top: floatColumn(), bottom: floatColumn(), topColors: colorColumn(), bottomColors: colorColumn() });
        const { bar } = this.scope;
        // Both values or none: a gradient needs its two ends.
        if (!(Number.isFinite(top) && Number.isFinite(bottom))) {
          clearGradient(gradient, bar);
          return;
        }
        gradient.top.set(bar, top);
        gradient.bottom.set(bar, bottom);
        gradient.topColors.set(bar, this.colorIndex(topColor));
        gradient.bottomColors.set(bar, this.colorIndex(bottomColor));
      },
    };
  }

  bgcolor(options: BackgroundOptions = {}): BackgroundHandle {
    this.declaring('bgcolor');
    const slot: ColorSlot<BackgroundDeclaration> = { declaration: { title: options.title ?? 'Background', ...shiftOf('bgcolor', options) }, colors: colorColumn() };
    this.backgrounds.push(slot);
    return {
      set: (color) => {
        slot.colors.set(this.scope.bar, color === undefined ? 0 : this.colorIndex(color));
      },
    };
  }

  /** Shapes the script draws, listed with its output. */
  addDrawings(list: ScriptDrawings): ScriptDrawings {
    this.drawingLists.push(list);
    return list;
  }

  barcolor(options: BarColorOptions = {}): BarColorHandle {
    this.declaring('barcolor');
    const colors = colorColumn();
    this.barColorSlots.push({ declaration: shiftOf('barcolor', options), colors });
    return {
      set: (color) => {
        colors.set(this.scope.bar, color === undefined ? 0 : this.colorIndex(color));
      },
    };
  }

  alertCondition(title: string, options: AlertConditionOptions = {}): AlertConditionHandle {
    this.declaring('alertCondition');
    const slot = { declaration: { title, ...(options.message ? { message: options.message } : {}) }, on: flagColumn() };
    this.conditions.push(slot);
    return {
      set: (on) => {
        slot.on.set(this.scope.bar, on ? 1 : 0);
        return on;
      },
    };
  }

  hline(price: number, options: HlineOptions = {}): void {
    this.declaring('hline');
    if (options.width !== undefined && !isLength(options.width)) throw new RangeError('hline: its width is a number of pixels above 0');
    this.levels.push({ price, ...options });
  }

  declarations(overlay: boolean): ScriptDeclarations {
    return {
      overlay,
      plots: this.plots.map((p) => p.declaration),
      shapes: this.shapes.map((s) => s.declaration),
      arrows: this.arrowSlots.map((a) => a.declaration),
      candles: this.candleSlots.map((c) => c.declaration),
      levels: [...this.levels],
      fills: this.fills.map((f) => f.declaration),
      backgrounds: this.backgrounds.map((b) => b.declaration),
      barColors: this.barColorSlots.length,
      barColorShifts: this.barColorSlots.map((painted) => painted.declaration),
      alertConditions: this.conditions.map((c) => c.declaration),
    };
  }

  output(length: number, errors: readonly ScriptError[]): ScriptOutput {
    return {
      length,
      plots: this.plots.map((p) => ({ ...p.declaration, values: p.values.view(length), colors: p.colors.view(length) })),
      shapes: this.shapes.map((s) => ({ ...s.declaration, on: s.on.view(length), ...(s.values ? { values: s.values.view(length) } : {}), colors: s.colors.view(length), textColors: s.textColors.view(length) })),
      arrows: this.arrowSlots.map((a) => ({ ...a.declaration, values: a.values.view(length), colors: a.colors.view(length) })),
      candles: this.candleSlots.map(({ declaration, prices: [open, high, low, close], colors, wickColors, borderColors }) => ({
        ...declaration, open: open.view(length), high: high.view(length), low: low.view(length), close: close.view(length), colors: colors.view(length),
        ...(wickColors ? { wickColors: wickColors.view(length) } : {}),
        ...(borderColors ? { borderColors: borderColors.view(length) } : {}),
      })),
      levels: [...this.levels],
      fills: this.fills.map(({ declaration, colors, gradient }) => ({
        ...declaration,
        colors: colors.view(length),
        ...(gradient ? { gradient: { top: gradient.top.view(length), bottom: gradient.bottom.view(length), topColors: gradient.topColors.view(length), bottomColors: gradient.bottomColors.view(length) } } : {}),
      })),
      backgrounds: this.backgrounds.map((b) => ({ ...b.declaration, colors: b.colors.view(length) })),
      barColors: this.barColorSlots.map((painted) => painted.colors.view(length)),
      barColorShifts: this.barColorSlots.map((painted) => painted.declaration),
      alertConditions: this.conditions.map((c) => ({ ...c.declaration, on: c.on.view(length) })),
      palette: [...this.palette],
      drawings: this.drawingLists.flatMap((list) => list.list()),
      errors: [...errors],
    };
  }
}

import type {
  IndicatorMarkerPosition,
  IndicatorMarkerShape,
  IndicatorOutput,
  IndicatorPlot,
  IndicatorPlotStyle,
  IndicatorValue,
  ViewportState,
} from '@tradecanvas/commons';
import { inkOn } from '@tradecanvas/commons';
import { barIndexToX } from '../viewport/ScaleMapping.js';
import { isDenseSlots } from './linePen.js';
import type { LengthOf } from './markLength.js';
import { finite } from './values.js';

/** A mark's size across, in CSS pixels, before it is fitted to the bars. */
const MARKER_SIZE = 8;
/** The smallest a mark gets when bars are close together. */
const MIN_MARKER_SIZE = 4;
/** The room between a mark and the bar it sits above or below, and between it and its words. */
const MARKER_GAP = 3;
/** The sizes a mark's own size is kept within, px across. */
const MARKER_SIZE_RANGE = [2, 40] as const;
/** A square's side, an arrow's shaft and a cross's arm, against the mark's size: they look as heavy as a triangle. */
const SQUARE_SIDE = 0.8;
const SHAFT_WIDTH = 0.4;
const ARM_WIDTH = 0.3;
/** A row of words, against their size. */
const ROW_HEIGHT = 1.25;
/** Room around a label's words, px across and up and down; its pointer's reach and half its base; its corners. */
const LABEL_PAD_X = 5;
const LABEL_PAD_Y = 3;
const POINTER_LENGTH = 5;
const POINTER_HALF = 4;
const LABEL_RADIUS = 3;
/** How much of the ground shows around a label, and around words with no bubble, px. */
const LABEL_RING = 1;
const GROUND_UNDER_WORDS = 1.5;
/** The inks a label's words are picked from, for the one that reads on its bubble. */
const LIGHT_INK = '#ffffff';
const DARK_INK = '#131722';

/** The face of the words by marks, and their ink where no bubble is behind them. */
export interface MarkWords {
  fontSize: number;
  fontFamily: string;
  ink: string;
  /** What they are drawn on: put under them, and around a label, to part them from what is there. */
  ground?: string;
}

export interface MarksDraw {
  ctx: CanvasRenderingContext2D;
  output: IndicatorOutput;
  series: readonly (IndicatorValue | null)[];
  plot: IndicatorPlot;
  /** The plot's own look, over the plot's. */
  own: IndicatorPlotStyle | undefined;
  from: number;
  to: number;
  viewport: ViewportState;
  toY: (v: number) => number;
  color: string;
  /** A point's own colour, for marks drawn one at a time. */
  colorOf: (val: IndicatorValue) => string;
  /** A point's own colour for its words, where its plot's bars give them one (`textPaletteBy`). */
  inkOf?: (val: IndicatorValue) => string | undefined;
  /** A point's own length for an arrow, where its plot's bars give them one (`length`). */
  lengthOf?: LengthOf;
  /** The points this pass draws. */
  take: (val: IndicatorValue) => boolean;
  position: IndicatorMarkerPosition;
  words: MarkWords;
}

type MarkerBar = { time: number; high?: number; low?: number };
type LabelShape = 'labelUp' | 'labelDown';
interface Place {
  x: number;
  /** The middle of the mark. */
  y: number;
  /** A label's tip is up, or an arrow with a length of its own points up. */
  up: boolean;
  val: IndicatorValue;
  /** How long the mark is from its top to its bottom, where it has a length of its own. */
  length?: number;
}

/** The arrows of a plot that gives them lengths: each bar's, and the way they point as declared. */
interface OwnLengths {
  lengthOf: LengthOf;
  up: boolean;
}

type ArrowShape = 'arrowUp' | 'arrowDown';

const isArrow = (shape: IndicatorMarkerShape): shape is ArrowShape => shape === 'arrowUp' || shape === 'arrowDown';

const isLabel = (shape: IndicatorMarkerShape): shape is LabelShape => shape === 'labelUp' || shape === 'labelDown';

const isSize = (size: unknown): size is number => typeof size === 'number' && Number.isFinite(size);

/** The size set for a mark: its style's, else the one its plot declares, kept within reason; none when neither sets one. */
function setSize(plot: IndicatorPlot, own: IndicatorPlotStyle | undefined): number | undefined {
  const set = isSize(own?.size) ? own.size : plot.size;
  return isSize(set) ? Math.min(MARKER_SIZE_RANGE[1], Math.max(MARKER_SIZE_RANGE[0], set)) : undefined;
}

/** A mark's size: the one set for it; with none, as wide as the bars allow. */
function markerSize(plot: IndicatorPlot, own: IndicatorPlotStyle | undefined, viewport: ViewportState): number {
  return setSize(plot, own) ?? Math.max(MIN_MARKER_SIZE, Math.min(MARKER_SIZE, viewport.barWidth + viewport.barSpacing));
}

/** Parts a text into what a reader sees as its characters, where the browser can: an accent stays on its letter. */
const GLYPHS = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

/**
 * The first character of `text` as a reader sees it, a pair of units kept
 * whole, after the blanks before it; none of a text that is empty or all
 * blanks, which would be a mark nobody sees.
 */
function firstGlyph(text: string | undefined): string | undefined {
  const seen = text?.trimStart();
  if (!seen) return undefined;
  const first = GLYPHS?.segment(seen)[Symbol.iterator]().next();
  if (first && !first.done) return first.value.segment;
  return String.fromCodePoint(seen.codePointAt(0)!);
}

/**
 * The character a markers plot draws as its marks, if it does: the first
 * of its `char`, unless the viewer has another shape than the plot's. The
 * plot's own shape in a style is no pick of theirs: the settings write it
 * when they put a style back.
 */
export function markCharacter(plot: Pick<IndicatorPlot, 'char' | 'shape'>, own?: Pick<IndicatorPlotStyle, 'shape'>): string | undefined {
  if (own?.shape !== undefined && own.shape !== (plot.shape ?? 'dot')) return undefined;
  return firstGlyph(plot.char);
}

/** A cross centred at (x, y): its twelve corners, upright or turned an eighth. */
function traceCross(ctx: CanvasRenderingContext2D, x: number, y: number, half: number, turned: boolean): void {
  const arm = half * ARM_WIDTH;
  const corners = [[-arm, -half], [arm, -half], [arm, -arm], [half, -arm], [half, arm], [arm, arm], [arm, half], [-arm, half], [-arm, arm], [-half, arm], [-half, -arm], [-arm, -arm]];
  const c = turned ? Math.SQRT1_2 : 1;
  const s = turned ? Math.SQRT1_2 : 0;
  corners.forEach(([dx, dy], i) => {
    const px = x + dx * c - dy * s;
    const py = y + dx * s + dy * c;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
}

/**
 * An arrow's outline, its middle at (x, y), `length` from its tip to its
 * tail: a head `half` each side and as long, on a shaft down the rest. One
 * no longer than a head is a head alone.
 */
function traceArrow(ctx: CanvasRenderingContext2D, up: boolean, x: number, y: number, half: number, length: number): void {
  // From the middle to the tip.
  const dir = up ? -1 : 1;
  const shaft = half * SHAFT_WIDTH;
  const tip = y + (dir * length) / 2;
  const tail = y - (dir * length) / 2;
  // From the middle, so that a mark's own arrow has it there to the last digit.
  const neck = length > half ? y + dir * (length / 2 - half) : tail;
  ctx.moveTo(x, tip);
  ctx.lineTo(x + half, neck);
  if (neck !== tail) {
    ctx.lineTo(x + shaft, neck);
    ctx.lineTo(x + shaft, tail);
    ctx.lineTo(x - shaft, tail);
    ctx.lineTo(x - shaft, neck);
  }
  ctx.lineTo(x - half, neck);
  ctx.closePath();
}

/** One mark's outline, centred at (x, y), `half` its half size, added to the path. */
function traceMark(ctx: CanvasRenderingContext2D, shape: IndicatorMarkerShape, x: number, y: number, half: number): void {
  if (shape === 'dot') {
    ctx.moveTo(x + half, y);
    ctx.arc(x, y, half, 0, Math.PI * 2);
    return;
  }
  if (shape === 'cross' || shape === 'xCross') {
    traceCross(ctx, x, y, half, shape === 'xCross');
  } else if (shape === 'square') {
    const s = half * SQUARE_SIDE;
    ctx.moveTo(x - s, y - s);
    ctx.lineTo(x + s, y - s);
    ctx.lineTo(x + s, y + s);
    ctx.lineTo(x - s, y + s);
  } else if (shape === 'diamond') {
    ctx.moveTo(x, y - half);
    ctx.lineTo(x + half, y);
    ctx.lineTo(x, y + half);
    ctx.lineTo(x - half, y);
  } else if (isArrow(shape)) {
    // A head over the near half, a shaft down the far one.
    traceArrow(ctx, shape === 'arrowUp', x, y, half, half * 2);
    return;
  } else {
    const tip = shape === 'triangleUp' ? -half : half;
    ctx.moveTo(x, y + tip);
    ctx.lineTo(x + half, y - tip);
    ctx.lineTo(x - half, y - tip);
  }
  ctx.closePath();
}

/** A label's outline, its tip at (x, tip), the bubble `body` high from `left`. */
function traceLabel(ctx: CanvasRenderingContext2D, up: boolean, x: number, tip: number, left: number, width: number, body: number): void {
  // From the tip to the bubble: down for one that points up.
  const dir = up ? 1 : -1;
  const top = up ? tip + POINTER_LENGTH : tip - POINTER_LENGTH - body;
  if (typeof ctx.roundRect === 'function') ctx.roundRect(left, top, width, body, LABEL_RADIUS);
  else ctx.rect(left, top, width, body);
  // Its base a pixel inside the bubble, traced the same way round, so no seam shows between them.
  const base = tip + dir * (POINTER_LENGTH + 1);
  // By the bubble's corners, where it is moved to stay in the pane; its tip stays on its bar.
  const room = Math.min(width / 2, POINTER_HALF + LABEL_RADIUS);
  const middle = Math.min(Math.max(x, left + room), left + width - room);
  ctx.moveTo(x, tip);
  ctx.lineTo(middle + dir * POINTER_HALF, base);
  ctx.lineTo(middle - dir * POINTER_HALF, base);
  ctx.closePath();
}

/**
 * The middles of the marks, `height` each: at the value (a label's tip on
 * it), above the bar's high or below its low, or at the pane's top or
 * bottom. Above and below read the bars the viewport carries
 * (`viewport.data`), which the chart gives the price pane only, and only a
 * bar the output has a value at (same time) is read; any other mark is at
 * its value, or, past the last bar, has no place. Zoomed out, one per pixel
 * column. An arrow with a length of its own (`own`) is placed as a mark
 * that high, and with its side it turns over on an inverted scale, so it
 * points at its bar still; of the bars in a pixel column, the longest is
 * the one drawn.
 */
function placesOf(d: MarksDraw, height: number, tip: LabelShape | null, own?: OwnLengths): Place[] {
  const { viewport, position, toY } = d;
  const bars = viewport.data as readonly MarkerBar[] | undefined;
  // On an inverted scale a bar's high is drawn below its low: above and below follow the screen.
  const away = viewport.invertScale ? -1 : 1;
  const dense = isDenseSlots(viewport);
  const byBar = position === 'aboveBar' || position === 'belowBar';
  const { y: top, height: tall } = viewport.chartRect;
  const places: Place[] = [];
  let lastCol = NaN;
  for (let i = d.from; i <= d.to; i++) {
    const val = d.series[i];
    const v = finite(val, d.plot.key);
    if (v === undefined || !d.take(val!)) continue;
    if (byBar && bars && i >= bars.length) continue;
    const x = barIndexToX(i, viewport);
    const length = own?.lengthOf(val!);
    if (dense) {
      const col = Math.floor(x);
      if (col === lastCol) {
        // The first bar of a column is its mark, unless a later one has a longer arrow.
        if (length === undefined || length <= (places[places.length - 1].length ?? 0)) continue;
        places.pop();
      }
      lastCol = col;
    }
    const bar = bars?.[i];
    const aligned = bar !== undefined && d.output.values.has(bar.time);
    const reach = MARKER_GAP + (length ?? height) / 2;
    let up = own ? own.up : tip === 'labelUp';
    let y = toY(v);
    if (position === 'top') y = top + reach;
    else if (position === 'bottom') y = top + tall - reach;
    else if (aligned && position === 'aboveBar' && bar.high !== undefined) {
      y = toY(bar.high) - away * reach;
      up = up !== (away < 0);
    } else if (aligned && position === 'belowBar' && bar.low !== undefined) {
      y = toY(bar.low) + away * reach;
      up = up !== (away < 0);
    } else if (tip) {
      // Off the pane's top or bottom, it turns to the other side of its value, where there is room.
      if (up ? y + height > top + tall && y - height >= top : y - height < top && y + height <= top + tall) up = !up;
      y += up ? height / 2 : -height / 2;
    }
    places.push(length === undefined ? { x, y, up, val: val! } : { x, y, up, val: val!, length });
  }
  return places;
}

/** A colour that is not seen: what a script gives for none. */
const isClear = (color: string): boolean => color === 'transparent' || /^#(?:[0-9a-f]{6}00|[0-9a-f]{3}0)$/i.test(color);

/** `x` moved so that words `width` wide centred on it are whole in the pane. */
function insideX(x: number, width: number, { chartRect }: ViewportState): number {
  const half = width / 2;
  return Math.max(chartRect.x + half, Math.min(x, chartRect.x + chartRect.width - half));
}

/** The rows of words centred on (x, y), on the ground when they are on nothing else. */
function writeRows(ctx: CanvasRenderingContext2D, rows: readonly string[], x: number, y: number, row: number, under: boolean): void {
  const first = y - ((rows.length - 1) * row) / 2;
  rows.forEach((text, i) => {
    if (under) ctx.strokeText(text, x, first + i * row);
    ctx.fillText(text, x, first + i * row);
  });
}

/** The widest of the rows. */
const widest = (ctx: CanvasRenderingContext2D, rows: readonly string[]): number => rows.reduce((most, text) => Math.max(most, ctx.measureText(text).width), 0);

/**
 * The colour of the words at `val`: their bar's own, else the plot's, else
 * `fallback`; none for words nobody would see, which are not written. With
 * no `fallback` the words go with their mark: those given no colour are
 * not written.
 */
function inkAt(d: MarksDraw, val: IndicatorValue, fallback: string | undefined): string | undefined {
  const ink = d.inkOf?.(val) ?? d.plot.textColor ?? fallback;
  return ink === undefined || isClear(ink) ? undefined : ink;
}

/**
 * The words by each mark, on the side away from its bar (inside the pane at
 * its edges). `seen` says whether their marks are: words by a mark that is
 * not seen are written only where they have a colour of their own.
 */
function drawWords(d: MarksDraw, rows: readonly string[], places: readonly Place[], half: number, seen: boolean): void {
  const { ctx, position, words, viewport } = d;
  const row = words.fontSize * ROW_HEIGHT;
  const tall = rows.length * row;
  const width = widest(ctx, rows);
  const inverted = viewport.invertScale === true;
  const asked = position === 'top' || (position === 'aboveBar' && inverted) || (position === 'belowBar' && !inverted);
  const { y: top } = viewport.chartRect;
  ctx.lineWidth = GROUND_UNDER_WORDS * 2;
  ctx.lineJoin = 'round';
  if (words.ground) ctx.strokeStyle = words.ground;
  for (const { x, y, val, length } of places) {
    const ink = inkAt(d, val, seen ? words.ink : undefined);
    if (ink === undefined) continue;
    ctx.fillStyle = ink;
    // Past the mark's own end, which an arrow with a length of its own has further out.
    const reach = (length === undefined ? half : length / 2) + MARKER_GAP + tall / 2;
    // Over a value at the pane's top, they go under it.
    const under = asked || (position === 'value' && y - reach - tall / 2 < top);
    writeRows(ctx, rows, insideX(x, width, viewport), under ? y + reach : y - reach, row, words.ground !== undefined);
  }
}

/** The marks as labels: a bubble each with its words, one at a time, so where they meet the latest is whole. */
function drawLabels(d: MarksDraw, shape: LabelShape, rows: readonly string[], size: number): void {
  const { ctx, words } = d;
  const row = words.fontSize * ROW_HEIGHT;
  // With no words, a bubble as wide as a mark.
  const width = rows.length > 0 ? widest(ctx, rows) + LABEL_PAD_X * 2 : Math.max(size, POINTER_HALF * 2);
  const body = rows.length > 0 ? (rows.length - 1) * row + words.fontSize + LABEL_PAD_Y * 2 : size;
  const height = body + POINTER_LENGTH;
  for (const { x, y, up, val } of placesOf(d, height, shape)) {
    const color = d.colorOf(val);
    const clear = isClear(color);
    const middle = insideX(x, width, d.viewport);
    if (!clear) {
      ctx.beginPath();
      traceLabel(ctx, up, x, up ? y - height / 2 : y + height / 2, middle - width / 2, width, body);
      if (words.ground) {
        // Half of it inside, under the fill.
        ctx.lineWidth = LABEL_RING * 2;
        ctx.strokeStyle = words.ground;
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (rows.length === 0) continue;
    const ink = inkAt(d, val, clear ? undefined : inkOn(color, LIGHT_INK, DARK_INK));
    if (ink === undefined) continue;
    ctx.fillStyle = ink;
    writeRows(ctx, rows, middle, up ? y + POINTER_LENGTH / 2 : y - POINTER_LENGTH / 2, row, false);
  }
}

/** The marks as a character each, as high as the size set for them or as the chart's words, and the plot's words beyond it. */
function drawChars(d: MarksDraw, char: string, rows: readonly string[]): void {
  const { ctx, words } = d;
  const size = setSize(d.plot, d.own) ?? words.fontSize;
  const places = placesOf(d, size, null);
  const clear = isClear(d.color);
  if (!clear) {
    ctx.font = `${size}px ${words.fontFamily}`;
    ctx.fillStyle = d.color;
    for (const { x, y } of places) ctx.fillText(char, x, y);
    ctx.font = `${words.fontSize}px ${words.fontFamily}`;
  }
  if (rows.length > 0) drawWords(d, rows, places, size / 2, !clear);
}

/** Whether a markers plot is drawn as labels, each with its own words, not a shape a pass. */
export function drawnAsLabels(plot: IndicatorPlot, own: IndicatorPlotStyle | undefined, viewport: ViewportState): boolean {
  // A plot's character is over its shape; another shape of the viewer's is over both.
  if (markCharacter(plot, own) !== undefined) return false;
  return isLabel(own?.shape ?? plot.shape ?? 'dot') && !isDenseSlots(viewport);
}

/** A shape on each bar with a value, all of one colour in one path, and the plot's words by each; labels one at a time. */
export function drawMarks(d: MarksDraw): void {
  const { ctx, words } = d;
  const size = markerSize(d.plot, d.own, d.viewport);
  const shape = d.own?.shape ?? d.plot.shape ?? 'dot';
  // Zoomed out, words would be a smear over the marks.
  const rows = d.plot.text && !isDenseSlots(d.viewport) ? d.plot.text.split('\n') : [];
  const labels = isLabel(shape) && drawnAsLabels(d.plot, d.own, d.viewport);
  // Zoomed out, a character would be a smear: the shape is drawn.
  const char = isDenseSlots(d.viewport) ? undefined : markCharacter(d.plot, d.own);
  const written = rows.length > 0 || labels || char !== undefined;
  if (written) {
    // The chart draws on with the same context: its font, alignment and pen are left as found.
    ctx.save();
    ctx.font = `${words.fontSize}px ${words.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }
  try {
    if (labels) {
      drawLabels(d, shape, rows, size);
      return;
    }
    if (char !== undefined) {
      drawChars(d, char, rows);
      return;
    }
    const drawn = shape === 'labelUp' ? 'triangleUp' : shape === 'labelDown' ? 'triangleDown' : shape;
    // Only an arrow has a length to draw a measure by.
    const own = isArrow(drawn) && d.lengthOf ? { lengthOf: d.lengthOf, up: drawn === 'arrowUp' } : undefined;
    const places = placesOf(d, size, null, own);
    ctx.beginPath();
    ctx.fillStyle = d.color;
    for (const { x, y, up, length } of places) {
      // A bar with no measure has an arrow the size of a mark, turned as the others are.
      if (own) traceArrow(ctx, up, x, y, size / 2, length ?? size);
      else traceMark(ctx, drawn, x, y, size / 2);
    }
    ctx.fill();
    if (rows.length > 0) drawWords(d, rows, places, size / 2, !isClear(d.color));
  } finally {
    if (written) ctx.restore();
  }
}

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
/** The inks a label's words are picked from, for the one that reads on its bubble. */
const LIGHT_INK = '#ffffff';
const DARK_INK = '#131722';

/** The face of the words by marks, and their ink where no bubble is behind them. */
export interface MarkWords {
  fontSize: number;
  fontFamily: string;
  ink: string;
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
}

const isLabel = (shape: IndicatorMarkerShape): shape is LabelShape => shape === 'labelUp' || shape === 'labelDown';

/** A mark's size: its style's, kept within reason, else as wide as the bars allow. */
function markerSize(own: IndicatorPlotStyle | undefined, viewport: ViewportState): number {
  const set = own?.size;
  if (typeof set === 'number' && Number.isFinite(set)) return Math.min(MARKER_SIZE_RANGE[1], Math.max(MARKER_SIZE_RANGE[0], set));
  return Math.max(MIN_MARKER_SIZE, Math.min(MARKER_SIZE, viewport.barWidth + viewport.barSpacing));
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
  } else if (shape === 'arrowUp' || shape === 'arrowDown') {
    // A head over the near half, a shaft down the far one.
    const dir = shape === 'arrowUp' ? -1 : 1;
    const shaft = half * SHAFT_WIDTH;
    ctx.moveTo(x, y + dir * half);
    ctx.lineTo(x + half, y);
    ctx.lineTo(x + shaft, y);
    ctx.lineTo(x + shaft, y - dir * half);
    ctx.lineTo(x - shaft, y - dir * half);
    ctx.lineTo(x - shaft, y);
    ctx.lineTo(x - half, y);
  } else {
    const tip = shape === 'triangleUp' ? -half : half;
    ctx.moveTo(x, y + tip);
    ctx.lineTo(x + half, y - tip);
    ctx.lineTo(x - half, y - tip);
  }
  ctx.closePath();
}

/** A label's outline, `height` in all with its pointer, centred at (x, y). */
function traceLabel(ctx: CanvasRenderingContext2D, shape: LabelShape, { x, y }: Place, width: number, height: number): void {
  // From the tip to the bubble: down for one that points up.
  const dir = shape === 'labelUp' ? 1 : -1;
  const tip = y - (dir * height) / 2;
  const body = height - POINTER_LENGTH;
  const top = dir > 0 ? tip + POINTER_LENGTH : tip - height;
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x - width / 2, top, width, body, LABEL_RADIUS);
  else ctx.rect(x - width / 2, top, width, body);
  // Its base a pixel inside the bubble, traced the same way round, so no seam shows between them.
  const base = tip + dir * (POINTER_LENGTH + 1);
  ctx.moveTo(x, tip);
  ctx.lineTo(x + dir * POINTER_HALF, base);
  ctx.lineTo(x - dir * POINTER_HALF, base);
  ctx.closePath();
}

/**
 * The middles of the marks, `height` each: at the value (a label's tip on
 * it), above the bar's high or below its low, or at the pane's top or
 * bottom. Above and below read the bars the viewport carries
 * (`viewport.data`), which the chart gives the price pane only, and only a
 * bar the output has a value at (same time) is read; any other mark is at
 * its value, or, past the last bar, has no place. Zoomed out, one per pixel
 * column.
 */
function placesOf(d: MarksDraw, height: number, tip: LabelShape | null): Place[] {
  const { viewport, position, toY } = d;
  const bars = viewport.data as readonly MarkerBar[] | undefined;
  // On an inverted scale a bar's high is drawn below its low: above and below follow the screen.
  const away = viewport.invertScale ? -1 : 1;
  const dense = isDenseSlots(viewport);
  const reach = MARKER_GAP + height / 2;
  const byBar = position === 'aboveBar' || position === 'belowBar';
  const atValue = tip === 'labelUp' ? height / 2 : tip === 'labelDown' ? -height / 2 : 0;
  const places: Place[] = [];
  let lastCol = NaN;
  for (let i = d.from; i <= d.to; i++) {
    const val = d.series[i];
    const v = finite(val, d.plot.key);
    if (v === undefined || !d.take(val!)) continue;
    if (byBar && bars && i >= bars.length) continue;
    const x = barIndexToX(i, viewport);
    if (dense) {
      const col = Math.floor(x);
      if (col === lastCol) continue;
      lastCol = col;
    }
    const bar = bars?.[i];
    const aligned = bar !== undefined && d.output.values.has(bar.time);
    let y = toY(v) + atValue;
    if (position === 'top') y = viewport.chartRect.y + reach;
    else if (position === 'bottom') y = viewport.chartRect.y + viewport.chartRect.height - reach;
    else if (aligned && position === 'aboveBar' && bar.high !== undefined) y = toY(bar.high) - away * reach;
    else if (aligned && position === 'belowBar' && bar.low !== undefined) y = toY(bar.low) + away * reach;
    places.push({ x, y });
  }
  return places;
}

/** The rows of words centred on (x, y). */
function writeRows(ctx: CanvasRenderingContext2D, rows: readonly string[], x: number, y: number, row: number): void {
  const first = y - ((rows.length - 1) * row) / 2;
  rows.forEach((text, i) => ctx.fillText(text, x, first + i * row));
}

/** The words by each mark, on the side away from its bar (inside the pane at its edges). */
function drawWords(d: MarksDraw, rows: readonly string[], places: readonly Place[], half: number): void {
  const { ctx, position, words } = d;
  const row = words.fontSize * ROW_HEIGHT;
  const inverted = d.viewport.invertScale === true;
  const under = position === 'top' || (position === 'aboveBar' && inverted) || (position === 'belowBar' && !inverted);
  const reach = half + MARKER_GAP + (rows.length * row) / 2;
  ctx.fillStyle = d.plot.textColor ?? words.ink;
  for (const { x, y } of places) writeRows(ctx, rows, x, under ? y + reach : y - reach, row);
}

/** The marks as labels: a bubble each, its words in it. */
function drawLabels(d: MarksDraw, shape: LabelShape, rows: readonly string[], size: number): void {
  const { ctx, words } = d;
  const row = words.fontSize * ROW_HEIGHT;
  const wide = rows.reduce((most, text) => Math.max(most, ctx.measureText(text).width), 0);
  // With no words, a bubble as wide as a mark.
  const width = rows.length > 0 ? wide + LABEL_PAD_X * 2 : Math.max(size, POINTER_HALF * 2);
  const body = rows.length > 0 ? rows.length * row + LABEL_PAD_Y * 2 : size;
  const height = body + POINTER_LENGTH;
  const places = placesOf(d, height, shape);
  ctx.beginPath();
  ctx.fillStyle = d.color;
  for (const place of places) traceLabel(ctx, shape, place, width, height);
  ctx.fill();
  if (rows.length === 0) return;
  ctx.fillStyle = d.plot.textColor ?? inkOn(d.color, LIGHT_INK, DARK_INK);
  const middle = shape === 'labelUp' ? POINTER_LENGTH / 2 : -POINTER_LENGTH / 2;
  for (const { x, y } of places) writeRows(ctx, rows, x, y + middle, row);
}

/** A shape on each bar with a value, all of one colour in one path, and the plot's words by each. */
export function drawMarks(d: MarksDraw): void {
  const { ctx, words } = d;
  const size = markerSize(d.own, d.viewport);
  const shape = d.own?.shape ?? d.plot.shape ?? 'dot';
  const dense = isDenseSlots(d.viewport);
  // Zoomed out, words would be a smear over the marks.
  const rows = d.plot.text && !dense ? d.plot.text.split('\n') : [];
  if (rows.length > 0) {
    // The chart draws on with the same context: its font and alignment are left as found.
    ctx.save();
    ctx.font = `${words.fontSize}px ${words.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }
  try {
    if (isLabel(shape) && !dense) {
      drawLabels(d, shape, rows, size);
      return;
    }
    const places = placesOf(d, size, null);
    ctx.beginPath();
    ctx.fillStyle = d.color;
    const drawn = shape === 'labelUp' ? 'triangleUp' : shape === 'labelDown' ? 'triangleDown' : shape;
    for (const { x, y } of places) traceMark(ctx, drawn, x, y, size / 2);
    ctx.fill();
    if (rows.length > 0) drawWords(d, rows, places, size / 2);
  } finally {
    if (rows.length > 0) ctx.restore();
  }
}

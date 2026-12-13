import type { IndicatorPoint, LineStyle, ResolvedIndicatorStyle, ViewportState } from '@tradecanvas/commons';
import { alphaOf, inkOn, lineDash, MONO_FONT_FAMILY, shownOver } from '@tradecanvas/commons';
import { barIndexToX, priceToYMapper } from '../viewport/ScaleMapping.js';

/** The dash of a dashed line an indicator draws: as its dashed plots. */
const DASH = [6, 4];
/** A line of words' height against their size. */
const LINE_HEIGHT = 1.25;
/** The inks a word's colour is picked from, for the one that reads on what is painted behind it. */
const LIGHT_INK = '#ffffff';
const DARK_INK = '#131722';
/** Less painted than this, the chart shows through more than what is painted. */
const HALF_PAINTED = 0.5;
/** The ground about words with nothing behind them, px across the stroke. */
const HALO_WIDTH = 3;

/** What an indicator's shapes are drawn with. */
export interface Draw {
  ctx: CanvasRenderingContext2D;
  viewport: ViewportState;
  toY: (value: number) => number;
  /** The indicator's first colour: a shape's that names none. */
  color: string;
  /** The chart's text colour: words with no bubble behind them. */
  ink: string;
  /** What the chart is drawn on, when known. */
  ground?: string;
  fontSize: number;
  fontFamily: string;
}

/** The words' face and ink where the chart gives none. */
const FONT_FAMILY = 'sans-serif';
const INK = '#787b86';

/** The look of an indicator, as far as its shapes go by it. */
export type ShapeStyle = Pick<ResolvedIndicatorStyle, 'colors'> & Partial<Pick<ResolvedIndicatorStyle, 'opacity'>>;

/** The chart's words: their size, face and ink. */
export interface Words {
  fontSize: number;
  fontFamily?: string;
  ink?: string;
  ground?: string;
}

export function drawOf(ctx: CanvasRenderingContext2D, viewport: ViewportState, style: ShapeStyle, { fontSize, fontFamily = FONT_FAMILY, ink = INK, ground }: Words): Draw {
  return { ctx, viewport, toY: priceToYMapper(viewport), color: style.colors[0] ?? ink, ink, ground, fontSize, fontFamily };
}

/** Draw faded as the indicator is, the context left as found: the chart draws the next indicator on it. */
export function faded(ctx: CanvasRenderingContext2D, style: ShapeStyle, draw: () => void): void {
  ctx.save();
  if (style.opacity !== undefined) ctx.globalAlpha *= style.opacity;
  try {
    draw();
  } finally {
    ctx.restore();
  }
}

/** The ink of words on what is painted behind them, and what goes about them where nothing is. */
export interface Ink {
  ink: string;
  halo?: string;
}

/**
 * The ink that reads on what is painted behind words, one over another, the
 * chart's ground under them all; the chart's own, with its ground about the
 * words, where nothing is painted or its colour cannot be read.
 */
export function inkFor(painted: readonly (string | undefined)[], d: Draw): Ink {
  const layers = painted.filter((color): color is string => color !== undefined && color !== '' && (alphaOf(color) ?? 1) > 0);
  const top = layers[layers.length - 1];
  const own: Ink = d.ground === undefined ? { ink: d.ink } : { ink: d.ink, halo: d.ground };
  // With no ground known, a thin tint is read as the chart that shows through it.
  if (top === undefined || (d.ground === undefined && layers.every((color) => (alphaOf(color) ?? 1) < HALF_PAINTED))) return own;
  const shown = layers.reduce((under, color) => shownOver(color, under), d.ground ?? top);
  return alphaOf(shown) === null ? own : { ink: inkOn(shown, LIGHT_INK, DARK_INK) };
}

export type Align = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';

export const xOf = (point: IndicatorPoint, viewport: ViewportState): number => barIndexToX(point.bar, viewport);

/** Whether a point is one to draw at: a script in plain JS may leave one out. */
export const isPoint = (point: IndicatorPoint | undefined): point is IndicatorPoint =>
  !!point && typeof point.bar === 'number' && typeof point.value === 'number';

/**
 * The last bar's place the pane reaches: past the last bar there is when the
 * view shows the empty space after it, where a drawing may be (the view's
 * range stops at the last bar).
 */
function lastBarInPane(viewport: ViewportState): number {
  const unit = viewport.barWidth + viewport.barSpacing;
  if (!(unit > 0) || !viewport.chartRect) return viewport.visibleRange.to;
  return Math.max(viewport.visibleRange.to, Math.ceil((viewport.offset + viewport.chartRect.width) / unit));
}

/**
 * Whether a shape over bars `lo` to `hi`, carried on `left` and `right`,
 * reaches the bars in view, `pad` bars more each way (a label's bubble is
 * wider than its bar).
 */
export function inView(lo: number, hi: number, viewport: ViewportState, left = false, right = false, pad = 1): boolean {
  const { from } = viewport.visibleRange;
  const to = lastBarInPane(viewport);
  // Carried on right, it reaches every bar after its first; left, every bar before its last.
  return (left || lo <= to + pad) && (right || hi >= from - pad);
}

export function stroke(d: Draw, color: string, width: number, style: LineStyle | undefined): void {
  const { ctx } = d;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(lineDash(style ?? 'solid', DASH, width));
  ctx.stroke();
  ctx.setLineDash([]);
}

export const linesOf = (text: string): string[] => text.split('\n');

/** How words are written, past their size and their ink: a label's, a cell's or a box's say. */
export interface Look {
  font?: unknown;
  bold?: unknown;
  italic?: unknown;
}

/**
 * The font words are written and measured in: the chart's face unless they
 * ask for the monospaced one, bold or italic only when they say so. Nothing
 * else of a look reaches the canvas: an indicator names no face of its own.
 */
export const fontOf = (d: Draw, size: number, look?: Look): string =>
  `${look?.italic === true ? 'italic ' : ''}${look?.bold === true ? 'bold ' : ''}${size}px ${look?.font === 'monospace' ? MONO_FONT_FAMILY : d.fontFamily}`;

/** The room words take: the widest of their lines, and all of them one under another. */
export function wordsSize(d: Draw, lines: readonly string[], size: number, look?: Look): { width: number; height: number } {
  d.ctx.font = fontOf(d, size, look);
  return {
    width: lines.reduce((widest, line) => Math.max(widest, d.ctx.measureText(line).width), 0),
    height: wordsHeight(lines, size),
  };
}

/** One line is as high as its size: the room between lines is between them. */
export const wordsHeight = (lines: readonly string[], size: number): number => size + (lines.length - 1) * size * LINE_HEIGHT;

/** Words about a point: `x` their left, middle or right, `y` the middle of them all. */
export function writeWords(d: Draw, lines: readonly string[], x: number, y: number, size: number, align: Align, { ink, halo }: Ink, look?: Look): void {
  const { ctx } = d;
  ctx.font = fontOf(d, size, look);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const step = size * LINE_HEIGHT;
  const first = y - ((lines.length - 1) * step) / 2;
  if (halo !== undefined) {
    ctx.strokeStyle = halo;
    ctx.lineWidth = HALO_WIDTH;
    ctx.lineJoin = 'round';
    lines.forEach((line, i) => ctx.strokeText(line, x, first + i * step));
  }
  ctx.fillStyle = ink;
  lines.forEach((line, i) => ctx.fillText(line, x, first + i * step));
}

import type { Point, Rect, Theme, ViewportState } from '@tradecanvas/commons';
import { formatPrice, formatVolumeLoc, withAlpha } from '@tradecanvas/commons';
import { readoutTextColors } from '../ui/chartType.js';

/** What the pointer is over in the book or the heatmap: a level's side, price and size, and with it the size from the market or the book's time. */
export interface DepthReading {
  side: 'bid' | 'ask';
  price: number;
  size: number;
  /** The size from the market to this level (a level of the book on the plot). */
  total?: number;
  /** When the book was recorded (a heatmap cell). */
  time?: number;
}

/** The words the readout writes, in the page's language. */
export interface DepthReadoutLabels {
  bid: string;
  ask: string;
  size: string;
  total: string;
}

/** How the readout writes its numbers. */
export interface DepthReadoutFormat {
  price: (price: number) => string;
  size: (size: number) => string;
  time: (time: number) => string;
}

/** Significant figures a size under a thousand is written with: 0.5321 BTC, 12.35, 812.4. */
const SIZE_FIGURES = 4;
const sizeFormats = new Map<string, Intl.NumberFormat>();

/**
 * A size resting in the book, in `locale`: shortened from a thousand on
 * (12.35K), else to four significant figures, so a fraction of a coin is not
 * written as 0 or 1.
 */
export function bookSizeText(size: number, locale = 'en-US'): string {
  if (!Number.isFinite(size)) return String(size);
  if (Math.abs(size) >= 1000) return formatVolumeLoc(size, locale);
  let format = sizeFormats.get(locale);
  if (!format) {
    try {
      format = new Intl.NumberFormat(locale, { maximumSignificantDigits: SIZE_FIGURES });
    } catch {
      format = new Intl.NumberFormat('en-US', { maximumSignificantDigits: SIZE_FIGURES });
    }
    sizeFormats.set(locale, format);
  }
  return format.format(size);
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

const DEFAULT_LABELS: DepthReadoutLabels = { bid: 'Bid', ask: 'Ask', size: 'Size', total: 'Total' };
const PAD_X = 8;
const PAD_Y = 6;
/** Room between a label and its value, and between two pairs on a line. */
const GAP = 6;
const PAIR_GAP = 12;
/** How far from the pointer the card sits. */
const POINTER_GAP = 14;
const RADIUS = 6;
/** Room kept from the plot's edges. */
const EDGE = 4;

/**
 * The level of the order book, or the heatmap's cell, under the pointer,
 * written in a small card beside it: its side and price, its size, and the
 * size from the market to it or when the book was recorded. Drawn with the
 * crosshair, so it follows every move of the pointer, not only a move to
 * another bar.
 */
export class DepthReadout {
  private labels: DepthReadoutLabels = DEFAULT_LABELS;
  private format: DepthReadoutFormat = {
    price: (p) => formatPrice(p, 2),
    size: (v) => bookSizeText(v),
    time: (t) => new Date(t).toISOString(),
  };

  private avoid: () => Rect | null = () => null;

  /** `read` says what is under the pointer, or null where nothing of the book is. */
  constructor(private readonly read: (point: Point, viewport: ViewportState) => DepthReading | null) {}

  /** A box the card keeps off, in the plot's pixels, as the floating tooltip's beside the same pointer; null when there is none. */
  setAvoid(avoid: () => Rect | null): void {
    this.avoid = avoid;
  }

  /** The words it writes; those left out keep theirs. */
  setLabels(labels: Partial<DepthReadoutLabels>): void {
    this.labels = { ...this.labels, ...labels };
  }

  setFormat(format: Partial<DepthReadoutFormat>): void {
    this.format = { ...this.format, ...format };
  }

  /**
   * The card moved off the box it avoids: above that box, else under it, else to
   * the pointer's other side; where none of them fits in the plot, it stays.
   */
  private clearOfAvoided(card: Rect, point: Point, plot: Rect): Point {
    const box = this.avoid();
    if (!box || !overlaps(card, box)) return { x: card.x, y: card.y };
    const otherX = card.x < point.x ? point.x + POINTER_GAP : point.x - POINTER_GAP - card.width;
    const tries: Point[] = [
      { x: card.x, y: box.y - GAP - card.height },
      { x: card.x, y: box.y + box.height + GAP },
      { x: otherX, y: card.y },
    ];
    const fits = (p: Point) =>
      p.x >= plot.x + EDGE && p.x + card.width <= plot.x + plot.width - EDGE &&
      p.y >= plot.y + EDGE && p.y + card.height <= plot.y + plot.height - EDGE &&
      !overlaps({ ...card, ...p }, box);
    return tries.find(fits) ?? { x: card.x, y: card.y };
  }

  render(ctx: CanvasRenderingContext2D, viewport: ViewportState, theme: Theme, point: Point | null): void {
    if (!point) return;
    const { chartRect } = viewport;
    const inPlot = point.x >= chartRect.x && point.x <= chartRect.x + chartRect.width && point.y >= chartRect.y && point.y <= chartRect.y + chartRect.height;
    if (!inPlot) return;
    const reading = this.read(point, viewport);
    if (!reading) return;

    const tone = readoutTextColors(theme);
    const head: [string, string][] = [[reading.side === 'bid' ? this.labels.bid : this.labels.ask, this.format.price(reading.price)]];
    const body: [string, string][] = [[this.labels.size, this.format.size(reading.size)]];
    if (reading.total !== undefined) body.push([this.labels.total, this.format.size(reading.total)]);
    const time = reading.time !== undefined ? this.format.time(reading.time) : null;

    const size = theme.font.sizeSmall;
    const lineH = Math.round(size * 1.45);
    const plain = `${size}px ${theme.font.family}`;
    const bold = `600 ${size}px ${theme.font.family}`;
    const measure = (text: string, font: string) => {
      ctx.font = font;
      return ctx.measureText(text).width;
    };
    const lineWidth = (pairs: [string, string][], valueFont: string) =>
      pairs.reduce((w, [label, value], i) => w + (i > 0 ? PAIR_GAP : 0) + measure(label, plain) + GAP + measure(value, valueFont), 0);
    const lines = time === null ? 2 : 3;
    const inner = Math.max(lineWidth(head, bold), lineWidth(body, plain), time === null ? 0 : measure(time, plain));
    const w = Math.ceil(inner) + PAD_X * 2;
    const h = lines * lineH + PAD_Y * 2;

    // Above the pointer and to its left, where the book's bars and the pointer's own line leave room;
    // turned to the other side by an edge of the plot.
    const right = chartRect.x + chartRect.width;
    const bottom = chartRect.y + chartRect.height;
    let x = point.x - POINTER_GAP - w;
    if (x < chartRect.x + EDGE) x = Math.min(point.x + POINTER_GAP, right - EDGE - w);
    let y = point.y - POINTER_GAP - h;
    if (y < chartRect.y + EDGE) y = Math.min(point.y + POINTER_GAP, bottom - EDGE - h);
    ({ x, y } = this.clearOfAvoided({ x, y, width: w, height: h }, point, chartRect));

    ctx.save();
    ctx.fillStyle = withAlpha(theme.background, 0.94);
    roundRect(ctx, x, y, w, h, RADIUS);
    ctx.fill();
    ctx.strokeStyle = theme.axisLine;
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, RADIUS);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const write = (pairs: [string, string][], row: number, labelColor: string, valueFont: string) => {
      let at = x + PAD_X;
      const mid = y + PAD_Y + row * lineH + lineH / 2;
      pairs.forEach(([label, value], i) => {
        if (i > 0) at += PAIR_GAP;
        ctx.font = i === 0 && row === 0 ? bold : plain;
        ctx.fillStyle = labelColor;
        ctx.fillText(label, at, mid);
        at += ctx.measureText(label).width + GAP;
        ctx.font = valueFont;
        ctx.fillStyle = theme.text;
        ctx.fillText(value, at, mid);
        at += ctx.measureText(value).width;
      });
    };
    write(head, 0, reading.side === 'bid' ? tone.up : tone.down, bold);
    write(body, 1, theme.textSecondary, plain);
    if (time !== null) {
      ctx.font = plain;
      ctx.fillStyle = theme.textSecondary;
      ctx.fillText(time, x + PAD_X, y + PAD_Y + 2 * lineH + lineH / 2);
    }
    ctx.restore();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

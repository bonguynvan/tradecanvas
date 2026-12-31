import type { ViewportState, Theme } from '@tradecanvas/commons';
import { priceToY } from '../viewport/ScaleMapping.js';
import { PRICE_AXIS_WIDTH, autoPricePrecision, formatPrice, lineDash } from '@tradecanvas/commons';
import { AXIS_TAG_TEXT_INSET, fillTag } from '../ui/shapes.js';
import { hLine } from '../charts/pixelGrid.js';
import { labelTextColor, tagFill } from '../ui/axisValueLabels.js';
import { tagColors, type TagColors } from '../ui/tagColors.js';
import { axisFigureFont, axisTagSize } from '../ui/chartType.js';
import { priceScaleText } from '../axis/PriceAxis.js';

/** Where the last-price tag went on the axis, and its colours: the countdown hangs under it. */
export interface LastPriceTag {
  x: number;
  y: number;
  width: number;
  height: number;
  /** The tag's fill. */
  color: string;
  /** Its text. */
  textColor: string;
}

/** Height (px) of the last-price tag. */
const TAG_HEIGHT = 20;
/** Decimals of a percent on the tag, as on the scale's own labels. */
const RELATIVE_DECIMALS = 2;

/** A day's limit as the chart draws it: its price and its colour. In the order ceiling, floor, reference. */
export interface LimitLine {
  price: number;
  color: string;
}

/** How near a price is to a limit to be at it, of the limit's size: a float's error, not a tick. */
const AT_LIMIT = 1e-9;

/**
 * The colour of the limit `price` is at (`limitIndexAt`); null between them, or with no limits known.
 */
function limitColorAt(price: number, limits?: readonly LimitLine[]): string | null {
  const at = limitIndexAt(price, limits);
  return at < 0 ? null : limits![at].color;
}

/**
 * Which of the day's limits `price` is at, by their order (0 the ceiling, 1
 * the floor, 2 the reference): at or over the ceiling, at or under the
 * floor, at the reference price. -1 between them, or with no limits known.
 */
export function limitIndexAt(price: number, limits?: readonly { price: number }[]): number {
  if (!limits || limits.length < 3) return -1;
  const [ceiling, floor, reference] = limits;
  const near = (limit: number) => Math.abs(limit) * AT_LIMIT;
  if (Number.isFinite(ceiling.price) && price >= ceiling.price - near(ceiling.price)) return 0;
  if (Number.isFinite(floor.price) && price <= floor.price + near(floor.price)) return 1;
  if (Number.isFinite(reference.price) && Math.abs(price - reference.price) <= near(reference.price)) return 2;
  return -1;
}

/**
 * Renders the current (last) price as a horizontal line with a badge.
 * Updates at high frequency without triggering full chart redraws.
 */
export class CurrentPriceLine {
  private price: number | null = null;
  private previousClose: number | null = null;
  /** The price is no bar's close (`setPriceOffBars`): its colour is its own, not the newest bar's. */
  private offBars = false;
  private visible = true;
  private flashUntil = 0;
  /** Fixed decimals for the tag; `null` follows the price axis. */
  private pricePrecision: number | null = null;
  private locale = 'en-US';
  private tag: LastPriceTag | null = null;

  setLocale(locale: string): void {
    this.locale = locale;
  }

  /**
   * The price shown, and the close its tag is measured from where it is not
   * told how the newest bar is drawn (see `renderLine`): rising or level
   * against it is up. Without one, it is measured from the price shown
   * before, and the same price again keeps what it was measured from:
   * measured from itself, a fall would show as a rise (a reconnect, a feed's
   * frame at an unchanged price).
   */
  setPrice(price: number, previousClose?: number): void {
    if (this.price !== null && price !== this.price) {
      this.flashUntil = Date.now() + 300;
    }
    this.offBars = false;
    if (previousClose !== undefined) this.previousClose = previousClose;
    else if (price !== this.price) this.previousClose = this.price ?? price;
    this.price = price;
  }

  /**
   * A price no bar shown closed at: a trade in hours that are hidden, a
   * host's own price away from its bars. It is up or down from the price
   * before, whatever the newest bar did, until a bar's close comes
   * (`setPrice`).
   */
  setPriceOffBars(price: number): void {
    this.setPrice(price);
    this.offBars = true;
  }

  setVisible(v: boolean): void {
    this.visible = v;
  }

  isVisible(): boolean {
    return this.visible;
  }

  setPricePrecision(precision: number | null): void {
    this.pricePrecision = precision;
  }

  getPrice(): number | null {
    return this.price;
  }

  /** The tag as last drawn; null when the last draw showed none. */
  getTag(): LastPriceTag | null {
    return this.tag;
  }

  /** The line and its axis tag together; `rises` as `renderLine` takes it. */
  render(ctx: CanvasRenderingContext2D, viewport: ViewportState, theme: Theme, limits?: readonly LimitLine[], rises?: boolean): void {
    this.renderLine(ctx, viewport, theme, limits, rises);
    this.renderTag(ctx, viewport, theme, limits, rises);
  }

  /**
   * Whether the price shows as risen. Told how the series draws its newest
   * bar (`rises`), it is as that bar is, so the tag and the bar beside it
   * are one colour: measured from the close before, a candle that
   * opened on a gap and sold off had a green tag beside it, and a chart's
   * first bars, with no close before, always a green one. The bar as drawn,
   * so on Heikin Ashi or Renko it is the colour of the bar beside it. Not
   * told (a line, an area, no bars), or at a price no bar closed at
   * (`setPriceOffBars`), it is measured from the close before.
   */
  private risen(rises: boolean | undefined): boolean {
    if (rises !== undefined && !this.offBars) return rises;
    return this.previousClose !== null && this.price !== null ? this.price >= this.previousClose : true;
  }

  /** Where the line is drawn and in what colour; null when it isn't drawn. */
  private placed(viewport: ViewportState, theme: Theme, limits?: readonly LimitLine[], rises?: boolean): { y: number; color: string; atLimit: boolean } | null {
    const look = theme.style?.lastPrice;
    if (!this.visible || this.price === null || look?.visible === false) return null;
    const y = priceToY(this.price, viewport);
    const { chartRect } = viewport;
    if (y < chartRect.y || y > chartRect.y + chartRect.height) return null;
    // At a day's limit, where the style says so, the limit's colour: a board's way of saying the price can go no further.
    const atLimit = look?.limitColors ? limitColorAt(this.price, limits) : null;
    if (atLimit !== null) return { y, color: atLimit, atLimit: true };
    const isUp = this.risen(rises);
    return { y, color: isUp ? (look?.up ?? theme.candleUp ?? '#1fa874') : (look?.down ?? theme.candleDown ?? '#e8505b'), atLimit: false };
  }

  /**
   * The line across the plot. Drawn under the chart's objects, so the labels of
   * orders and positions near the last price stay readable over it. `rises`
   * is how the series draws its newest bar (`ChartRendererInterface.rises`):
   * given, the line and the tag are in that bar's colour.
   */
  renderLine(ctx: CanvasRenderingContext2D, viewport: ViewportState, theme: Theme, limits?: readonly LimitLine[], rises?: boolean): void {
    const at = this.placed(viewport, theme, limits, rises);
    if (!at) return;
    const { y, color } = at;
    const { chartRect } = viewport;
    const look = theme.style?.lastPrice;
    const isFlashing = Date.now() < this.flashUntil;

    // A dotted hairline (unless its style says otherwise): solid, it reads as a line somebody drew.
    const width = look?.width ?? 1;
    ctx.setLineDash(lineDash(look?.style ?? 'dotted', [4, 3], width));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = isFlashing ? 1 : 0.7;
    ctx.beginPath();
    hLine(ctx, chartRect.x, chartRect.x + chartRect.width, Math.round(y) + 0.5, width);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /** What the tag says on `viewport`'s scale, for the axis to be as wide as it; null without a price. */
  tagText(viewport: ViewportState): string | null {
    return this.price === null ? null : this.priceText(this.price, viewport);
  }

  private priceText(price: number, viewport: ViewportState): string {
    // On a percent or indexed scale it reads as the scale does, as the overlays' tags do.
    const relative = (viewport.scaleMode === 'percentage' || viewport.scaleMode === 'indexedTo100') && viewport.scaleBaseline;
    if (relative) return priceScaleText(price, viewport, RELATIVE_DECIMALS, this.locale);
    if (viewport.formatPrice) return viewport.formatPrice(price);
    return formatPrice(price, this.pricePrecision ?? autoPricePrecision(viewport.priceRange.min, viewport.priceRange.max), this.locale);
  }

  /** The price's tag on the axis, over the axis and its other tags. */
  renderTag(ctx: CanvasRenderingContext2D, viewport: ViewportState, theme: Theme, limits?: readonly LimitLine[], rises?: boolean): void {
    this.tag = null;
    const at = this.placed(viewport, theme, limits, rises);
    if (!at || this.price === null) return;
    const { y, color } = at;
    const { chartRect } = viewport;

    // Price badge on axis
    const axisX = chartRect.x + chartRect.width + 1;
    const text = this.priceText(this.price, viewport);
    // The size the axis's width is measured with (`requiredPriceAxisWidth`).
    ctx.font = axisFigureFont(axisTagSize(theme.font.sizeSmall), theme.font.family);
    // The axis's width, as every tag on it is: an order's, an alert's and this one line up edge to edge.
    const badgeWidth = (viewport.priceAxisWidth ?? PRICE_AXIS_WIDTH) - 2;

    // The tag in a colour of its own where the look sets one (the line keeps the day's); its text the same way.
    const look = theme.style?.lastPrice;
    // At a limit the limit's colour is the tag's, over a look's own: the key is there to say the price is at it.
    const { fill, ink: textColor } = at.atLimit ? inkedTag(color) : dayTag(color, look?.labelBackground ?? null, look?.labelText ?? null);
    ctx.fillStyle = fill;
    fillTag(ctx, axisX, y - TAG_HEIGHT / 2, badgeWidth, TAG_HEIGHT, theme);
    this.tag = { x: axisX, y: y - TAG_HEIGHT / 2, width: badgeWidth, height: TAG_HEIGHT, color: fill, textColor };

    ctx.fillStyle = textColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, axisX + AXIS_TAG_TEXT_INSET, y);
  }
}

/**
 * The contrast white has on a bar's colour, at the least, for the tag to take white words: under a
 * drawing's, as a dark chart's green (2.26:1) is lighter than its red and the two are to be written alike.
 */
const DAY_DEEPENED_FROM = 2.1;

/** A tag in `color` with the ink that reads on it best, dark or light. */
function inkedTag(color: string): TagColors {
  const fill = tagFill(color);
  return { fill, ink: labelTextColor(fill) };
}

/**
 * The last price's tag in its bar's colour: white, on a shade of it deep enough to read. A look's own
 * colours are the look's to choose: beside one of them the other is as it reads best with it.
 */
function dayTag(color: string, background: string | null, text: string | null): TagColors {
  if (background !== null) return { fill: background, ink: text ?? labelTextColor(background) };
  if (text !== null) return { fill: tagFill(color), ink: text };
  return tagColors(color, DAY_DEEPENED_FROM);
}

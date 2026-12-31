import { axisFigureFont, chartFont } from '../ui/chartType.js';
import { LayerType } from '@tradecanvas/commons';
import type { Size, ViewportState, Theme, DataSeries, Rect, PaneStyle, IndicatorLevelLook, DividerRect } from '@tradecanvas/commons';
import type { VolumeProfileDraw } from '../charts/VolumeProfileRenderer.js';
import { levelStrokes } from './levelLooks.js';
import { priceToY, yToPrice, xToBarIndex, barIndexToX } from '../viewport/ScaleMapping.js';
import { DARK_PRICE_LIMITS, LIGHT_PRICE_LIMITS, PRICE_AXIS_WIDTH, autoPricePrecision, contrastRatio, formatPrice, inkOn, lineDash, priceTagText, readableOn, withAlpha } from '@tradecanvas/commons';
import { priceScaleText, stepTicks } from '../axis/PriceAxis.js';
import { MIN_PANE_PLOT_HEIGHT, panelScale, panelTagText } from '../axis/panelAxisTexts.js';
import { LayerManager } from './LayerManager.js';
import { AXIS_LABEL_HEIGHT, labelTextColor, tagFill, darkInkReads, layoutAxisValueLabels, drawAxisValueLabels, type AxisValueLabel, type FixedAxisTag } from '../ui/axisValueLabels.js';
import { RenderLoop } from './RenderLoop.js';
import { DPRManager } from './DPRManager.js';
import type { CanvasLayer } from './CanvasLayer.js';
import type { GpuBackground, GpuDrawn, GpuRecorder, GpuRenderer } from './gpu.js';
import { canvasPlan, recordSteps, type DrawStep, type PaneSteps, type StepPlan } from './plotSteps.js';
import { CandlestickRenderer } from '../charts/CandlestickRenderer.js';
import type { ChartRendererInterface } from '../charts/ChartRenderer.js';
import { gridFitsGpu, type GridRenderer } from '../axis/GridRenderer.js';
import type { GridMarks } from '../axis/gridLines.js';
import { crosshairLooks } from '../interaction/crosshairLooks.js';
import { crispX, crispY, hLine, vLine } from '../charts/pixelGrid.js';
import type { PriceAxis } from '../axis/PriceAxis.js';
import type { TimeAxis } from '../axis/TimeAxis.js';
import type { CrosshairHandler } from '../interaction/CrosshairHandler.js';
import type { IndicatorEngine } from '../indicators/IndicatorEngine.js';
import { valuePlots } from '../indicators/plots.js';
import type { DrawingRenderer } from '../drawings/DrawingRenderer.js';
import type { TradingRenderer } from '../trading/TradingRenderer.js';
import { limitIndexAt, type CurrentPriceLine } from '../realtime/CurrentPriceLine.js';
import type { ChartLegend } from '../ui/ChartLegend.js';
import type { Watermark } from '../ui/Watermark.js';
import { COUNTDOWN_HEIGHT, type BarCountdown } from '../ui/BarCountdown.js';
import type { SessionBreaks } from '../ui/SessionBreaks.js';
import type { VolumeRenderer } from '../charts/VolumeRenderer.js';
import type { CompareRenderer } from '../charts/CompareRenderer.js';
import type { AlertManager } from '../features/AlertManager.js';
import type { SignalMarkerManager } from '../features/SignalMarkerManager.js';
import type { ChartMarkManager } from '../features/ChartMarkManager.js';
import type { TradeZoneManager } from '../features/TradeZoneManager.js';
import { AXIS_TAG_TEXT_INSET, fillTag } from '../ui/shapes.js';
import { alignAxisTags, type AxisTagBox } from '../axis/alignAxisTags.js';
import type { PriceLineKind } from '../ui/PriceLines.js';
import { Entrance } from './entrance.js';

/** Height of an indicator pane's title strip; the indicator draws below it. */
const PANEL_HEADER_HEIGHT = 20;
/** The bar across a pane's top, CSS px. */
const PANE_DIVIDER_HEIGHT = 3;
/** How thick the band over a divider under the pointer is: the divider and as much again on each side of it. */
const LIT_DIVIDER_HEIGHT = 9;
/** How much of the text's colour the band is: seen on both grounds, and the chart under it still read. */
const LIT_DIVIDER_ALPHA = 0.16;
/** The contrast a theme's own ink has on a limit's tag to be written there. */
const LIMIT_INK_CONTRAST = 4.5;
/** Height of a price limit's tag on the axis: a quote's and an indicator's value's. */
const LIMIT_TAG_HEIGHT = 16;
/** Half the last price's tag (`CurrentPriceLine`) and of a high/low or bid/ask tag (`PriceLines`). */
const LAST_TAG_HALF = 10;
const QUOTE_TAG_HALF = 8;

/** Where the price axis's fixed tags go (`axisTagPlan`). */
interface AxisTagPlan {
  /** Each tag's span as placed, for value tags and the scale's labels to keep clear of. */
  fixed: FixedAxisTag[];
  quote: Map<PriceLineKind, number>;
  /** By the order of `limitLines`. */
  limits: (number | undefined)[];
  /** By the order of `axisBadgeLines`; undefined when the badges spread among themselves. */
  trading: number[] | undefined;
}
/** How the volume profile is drawn this frame: neutral over the liquidity heatmap, whose cells are the candles' colours, once it has a book to draw. */
function profileDraw(ctx: RenderContext): VolumeProfileDraw {
  return { neutral: !!(ctx.depthHeatmap?.isVisible() && ctx.depthHeatmap.hasData()) };
}

/** Of a theme's ground and text, the one a filled tag is written in: its darker for a fill that takes dark ink, its lighter for one that takes light. */
function themeInkOn(fill: string, ground: string, text: string): string {
  const darker = inkOn('#ffffff', ground, text);
  const lighter = darker === ground ? text : ground;
  return darkInkReads(fill) ? darker : lighter;
}

/** Decimals a price limit shows when neither the chart nor the market sets them. */
const LIMIT_DECIMALS = 2;

type PriceLimits = NonNullable<RenderContext['priceLimits']>;

/** The contrast a limit's name and price need on the plot and on their tag: WCAG's for text. */
const LIMIT_TEXT_CONTRAST = 4.5;

/**
 * The day's ceiling, floor and reference: each line's price, name and colour
 * (the market's, else the theme's), shaded toward the theme's text until its
 * name reads on the background. Colours that already read stay as they are.
 */
function limitLines(limits: PriceLimits, theme?: Theme): { price: number; color: string; label: string }[] {
  // A theme of your own without colours of its own: the light ones on paper, the dark ones on the dark.
  const own = theme?.priceLimits ?? (theme?.background && isPaper(theme.background) ? LIGHT_PRICE_LIMITS : DARK_PRICE_LIMITS);
  const readable = (color: string) => theme?.background && theme.text
    ? readableShade(color, theme.background, theme.text)
    : color;
  return [
    { price: limits.ceiling, color: readable(limits.colors?.ceiling ?? own.ceiling), label: 'CE' },
    { price: limits.floor, color: readable(limits.colors?.floor ?? own.floor), label: 'FL' },
    { price: limits.reference, color: readable(limits.colors?.reference ?? own.reference), label: 'REF' },
  ];
}

/** Whether a background is light: black text reads on it better than white. */
function isPaper(background: string): boolean {
  return inkOn(background, '#000000', '#ffffff') === '#000000';
}

/** The shades worked out, by colour, background and ink: a frame draws the same few each time. */
const shades = new Map<string, string>();
/** Shades kept before the cache starts again (themes and markets come in a handful of colours). */
const SHADES_KEPT = 64;

/** `readableOn` at the limits' contrast, worked out once for each colour on each background. */
function readableShade(color: string, background: string, ink: string): string {
  const key = `${color}|${background}|${ink}`;
  let shade = shades.get(key);
  if (shade === undefined) {
    if (shades.size >= SHADES_KEPT) shades.clear();
    shade = readableOn(color, background, ink, LIMIT_TEXT_CONTRAST);
    shades.set(key, shade);
  }
  return shade;
}

/** `steps` recorded in one region, all or none: a recorder holding all of them, or null. */
function recordAll(recorder: GpuRecorder | null, clip: Rect, steps: readonly DrawStep[]): GpuRecorder | null {
  if (!recorder) return null;
  // No text: there is no 2D layer between the GPU's background and its bars.
  const region = recorder.region(clip, { text: false });
  return steps.every((step) => region.step(step)) ? recorder : null;
}


/**
 * The pane's price at the pointer, as tall as the crosshair's tag on the chart's axis, so it
 * covers a selected drawing's label at the same price rather than half of it.
 */
const PANE_BADGE_HEIGHT = 20;

export interface PanelRenderInfo {
  instanceId: string;
  /** Other instances drawn in this pane, on its scale. */
  members?: string[];
  rect: Rect;
  viewport: ViewportState;
  /** Its own background and separator, over the panes' style. */
  style?: PaneStyle;
}

export interface RenderContext {
  chartRenderer: ChartRendererInterface | null;
  gridRenderer: GridRenderer | null;
  priceAxis: PriceAxis | null;
  /**
   * The left price scale, when shown: overlays on it draw with this viewport
   * (its own range), and its axis sits left of the plot, `leftAxisWidth` wide.
   */
  leftViewport?: ViewportState | null;
  leftPriceAxis?: PriceAxis | null;
  leftAxisWidth?: number;
  timeAxis: TimeAxis | null;
  crosshairHandler: CrosshairHandler | null;
  indicatorEngine: IndicatorEngine | null;
  drawingRenderer: DrawingRenderer | null;
  tradingRenderer: TradingRenderer | null;
  /** The order book on the plot, under the orders; it needs no trading layer. */
  depthOverlay?: import('../trading/DepthOverlay.js').DepthOverlayLayer | null;
  /** The book's level, or the heatmap's cell, under the pointer, written beside it with the crosshair. */
  depthReadout?: import('../trading/DepthReadout.js').DepthReadout | null;
  currentPriceLine: CurrentPriceLine | null;
  chartLegend: ChartLegend | null;
  volumeRenderer: VolumeRenderer | null;
  volumeProfile: import('../charts/VolumeProfileRenderer.js').VolumeProfileRenderer | null;
  marketProfile: import('../charts/MarketProfileRenderer.js').MarketProfileRenderer | null;
  depthHeatmap: import('../charts/DepthHeatmapRenderer.js').DepthHeatmapRenderer | null;
  periodLevels: import('../charts/PeriodLevelsRenderer.js').PeriodLevelsRenderer | null;
  pivotMarkers: import('../charts/PivotMarkersRenderer.js').PivotMarkersRenderer | null;
  watermark: Watermark | null;
  barCountdown: BarCountdown | null;
  sessionBreaks: SessionBreaks | null;
  sessionShading: import('../ui/SessionShading.js').SessionShading | null;
  compareRenderer: CompareRenderer | null;
  /**
   * The scale the compare lines on a scale of their own
   * (`CompareRenderer.setOwnScale`) are read on: the left scale's
   * (`leftViewport`), which then also carries their latest closes as tags.
   * Unset, every line is on the price scale.
   */
  compareViewport?: ViewportState | null;
  /** The visible high and low, the bid and the ask. */
  priceLines?: import('../ui/PriceLines.js').PriceLines | null;
  alertManager: AlertManager | null;
  signalMarkerManager: SignalMarkerManager | null;
  /** Marks on the chart (headlines, earnings dates); null with the feature off. */
  chartMarkManager?: ChartMarkManager | null;
  measureOverlay: import('../features/MeasureOverlay.js').MeasureOverlay | null;
  selectionBoxOverlay?: import('../features/SelectionBoxOverlay.js').SelectionBoxOverlay | null;
  /** The "+" by the price axis, level with the crosshair. */
  priceAxisAddButton?: import('../interaction/PriceAxisAddButton.js').PriceAxisAddButton | null;
  tradeZoneManager: TradeZoneManager | null;
  panels: PanelRenderInfo[];
  priceLimits?: { ceiling: number; floor: number; reference: number; colors?: { ceiling?: string; floor?: string; reference?: string } } | null;
  timeAxisY?: number;
  viewport: ViewportState;
  theme: Theme;
  data: DataSeries;
  /** Moves when a bar of `data` was replaced in place (a correction): the GPU writes the bars again (`GpuFrame.seriesRevision`). */
  seriesRevision?: number;
  /** Tag each indicator line's latest value on its value axis (default on). */
  indicatorValueLabels?: boolean;
  /** Move the price axis's tags apart where they would cover one another, the last price's staying on its line (default on). */
  alignAxisLabels?: boolean;
  /** Mark the selected (or the drawn) drawing's span on the axes (default on). */
  drawingAxisSpans?: boolean;
  /** Price text as the price axis writes it (precision, locale). */
  formatPrice?: (price: number) => string;
  /** BCP 47 locale for number formatting. Defaults to 'en-US' when not set. */
  numberLocale?: string;
  /** Write each indicator pane's name, and the values under the cursor, in its header (default). Off when the host labels panes itself. */
  paneTitles?: boolean;
  /** The divider under the pointer or being dragged, as the layout places it: drawn lit. */
  litDivider?: Pick<DividerRect, 'rect' | 'orientation'> | null;
  /** Draw registered overlay plugins for a layer (populated by the Chart). */
  renderOverlayPlugins?: ((ctx: CanvasRenderingContext2D, layer: 'main' | 'overlay' | 'ui') => void) | null;
}

/**
 * Draws a chart's frames from a `RenderContext`, on any 2D context: it has
 * no canvas of its own and needs no page, so a frame can be drawn where
 * there is none (a canvas made in Node, an OffscreenCanvas in a worker) as
 * well as for a picture of a chart that is on the screen.
 */
export class FrameRenderer {
  /**
   * Draws a whole frame on `c`, in CSS pixels and all in Canvas 2D: the
   * scene, then what follows the pointer and the legend over it. The ground
   * is the caller's: nothing is cleared or filled first. Scale the context
   * for a picture of more pixels than the chart has CSS ones.
   */
  drawFrame(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    const { chartRect } = ctx.viewport;
    if (!(chartRect.width > 0) || !(chartRect.height > 0)) return;
    this.renderScene(c, ctx, null);
    this.renderTop(c, ctx);
  }

  /**
   * The GPU's part of a scene, for a frame drawer that has one: what it
   * drew, and what is left for Canvas 2D. This one has none: the plot is
   * all Canvas 2D's.
   */
  protected renderGpu(
    _gpu: GpuRenderer,
    _ctx: RenderContext,
    _scene: CanvasRenderingContext2D,
    plot: DrawStep[],
    _panes: readonly PaneSteps[],
  ): { drawn: GpuDrawn; plan: StepPlan } {
    return { drawn: { series: false, volume: false, background: false }, plan: canvasPlan(plot) };
  }

  /** Everything that only changes with data, viewport or chart objects, on `c`: with `gpu`, what it draws is left to it. */
  protected renderScene(c: CanvasRenderingContext2D, ctx: RenderContext, gpu: GpuRenderer | null): void {
    const { viewport, theme, data } = ctx;
    // Candles the GPU draws itself; any other series is a step like the rest.
    const native = !!gpu && ctx.chartRenderer instanceof CandlestickRenderer;
    const series: DrawStep[] = ctx.chartRenderer ? [(s) => ctx.chartRenderer!.render(s, data, viewport, theme)] : [];
    const plot: DrawStep[] = [
      ...(native ? [] : series),
      // Bars painted by indicators, right over the bars and under every line.
      ...(ctx.indicatorEngine?.overlayDraws(viewport, ctx.leftViewport ?? undefined, 'bars') ?? []),
      ...(ctx.compareRenderer ? [this.compareStep(ctx.compareRenderer, data, viewport, theme, ctx.compareViewport ?? null)] : []),
      ...(ctx.indicatorEngine?.overlayDraws(viewport, ctx.leftViewport ?? undefined) ?? []),
    ];
    const panes = this.paneSteps(ctx);
    let drawn: GpuDrawn = { series: false, volume: false, background: false };
    let plan = canvasPlan(plot);

    if (gpu) {
      ({ drawn, plan } = this.renderGpu(gpu, ctx, c, plot, panes));
      // The GPU drew nothing (its context is lost): its candles go first.
      if (native && !drawn.series) plan = { ...plan, plot: [...series, ...plan.plot] };
    } else {
      this.renderBackground(c, ctx);
    }

    // --- Series, volume, overlay indicators (clipped to the main chart) ---
    c.save();
    c.beginPath();
    c.rect(viewport.chartRect.x, viewport.chartRect.y, viewport.chartRect.width, viewport.chartRect.height);
    c.clip();
    if (!gpu) {
      // Indicators' backgrounds, then the liquidity heatmap: behind volume and candles.
      for (const step of this.backgroundSteps(ctx)) step(c);
      ctx.depthHeatmap?.render(c, viewport, theme);
    }
    // Volume bars (drawn first, behind candles)
    if (!drawn.volume) ctx.volumeRenderer?.render(c, data, viewport, theme);
    if (!gpu) {
      ctx.volumeProfile?.render(c, data, viewport, theme, profileDraw(ctx));
      ctx.marketProfile?.render(c, data, viewport, theme);
    }
    // The series, compare and overlays: what the GPU didn't draw, over what it did.
    plan.plotText?.drawText(c);
    for (const step of plan.plot) step(c);
    ctx.periodLevels?.render(c, data, viewport, theme);
    ctx.pivotMarkers?.render(c, data, viewport, theme);
    ctx.indicatorEngine?.renderOverlayTables(c, viewport);
    ctx.renderOverlayPlugins?.(c, 'main');
    c.restore();

    this.renderPanels(c, ctx, panes, plan);
    this.renderLitDivider(c, ctx);

    // Where the price axis's tags go, placed together so none covers another.
    const axisTags = this.axisTagPlan(ctx);

    // --- Chart objects: limits, trade zones, drawings, orders, markers, alerts ---
    if (ctx.priceLimits) this.renderPriceLimits(c, viewport, theme, ctx.priceLimits, ctx.formatPrice, axisTags.limits);
    ctx.tradeZoneManager?.render(c, viewport, theme);
    // Before the drawings, which leave off the plot what the axes will say.
    ctx.drawingRenderer?.setLevelPricesOnAxis?.(this.tagsDrawingSpans(ctx) && ctx.priceAxis !== null);
    ctx.drawingRenderer?.render(c, viewport, theme);
    // The price lines (high, low, bid, ask, the last price) under the orders and positions,
    // whose labels sit on them when the price is near.
    ctx.priceLines?.render(c, viewport, theme, data);
    // The day's limits as drawn, for a last price that takes their colour at them (`lastPrice.limitColors`).
    const limitsDrawn = ctx.priceLimits && theme.style?.lastPrice.limitColors ? limitLines(ctx.priceLimits, theme) : undefined;
    // How the series draws its newest bar, whose colour the last price takes; a line or an area says nothing.
    const newestRises = data.length > 0 ? ctx.chartRenderer?.rises?.(data, data.length - 1) : undefined;
    ctx.currentPriceLine?.renderLine(c, viewport, theme, limitsDrawn, newestRises);
    ctx.depthOverlay?.render(c, viewport, theme);
    ctx.tradingRenderer?.render(c, viewport, theme);
    ctx.signalMarkerManager?.render(c, viewport, theme);
    ctx.alertManager?.render(c, viewport, theme);
    // The marks last on the plot: a hovered one's words go over what is drawn there.
    ctx.chartMarkManager?.render(c, viewport, theme);

    // --- Axes and price tags ---
    // Tags are placed first: value tags step around the fixed ones (last
    // price, high/low, orders), and the scale's labels give way to them all.
    const fixedTags = axisTags.fixed;
    const valueTags = ctx.indicatorValueLabels !== false ? this.overlayValueTags(ctx, fixedTags) : [];
    // Each by its whole height: the last price's tag spans the countdown's strip under it as well.
    ctx.priceAxis?.render(c, viewport, theme, 'right', [...fixedTags, ...valueTags.map((t) => ({ y: t.y, half: AXIS_LABEL_HEIGHT / 2 }))]);
    drawAxisValueLabels(c, valueTags, viewport.chartRect.x + viewport.chartRect.width, viewport.priceAxisWidth ?? PRICE_AXIS_WIDTH, theme);
    if (ctx.leftViewport) {
      // Its tags placed first, as the price scale's are: its labels give way to them.
      const leftTags = this.leftValueTags(ctx, ctx.leftViewport, data);
      ctx.leftPriceAxis?.render(c, ctx.leftViewport, theme, 'left', leftTags.map((t) => ({ y: t.y, half: AXIS_LABEL_HEIGHT / 2 })));
      drawAxisValueLabels(c, leftTags, ctx.leftViewport.chartRect.x - (ctx.leftAxisWidth ?? PRICE_AXIS_WIDTH), ctx.leftAxisWidth ?? PRICE_AXIS_WIDTH, theme);
    }
    // Trading axis badges paint ON TOP of the regular price axis labels
    // so position entry prices and order trigger prices are always visible.
    ctx.tradingRenderer?.renderAxisBadges(c, viewport, theme, axisTags.trading);
    ctx.priceLines?.renderAxisTags(c, viewport, theme, data, axisTags.quote);
    ctx.currentPriceLine?.renderTag(c, viewport, theme, limitsDrawn, newestRises);
    ctx.timeAxis?.render(c, viewport, theme, data, ctx.timeAxisY);
    this.renderPanelAxes(c, ctx);
    this.renderDrawingSpans(c, ctx);
  }

  private tagsDrawingSpans(ctx: RenderContext): boolean {
    return ctx.drawingAxisSpans !== false && ctx.crosshairHandler !== null;
  }

  /** The selected (or the drawn) drawing's span on the axes, over their labels and tags. */
  private renderDrawingSpans(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    ctx.crosshairHandler?.beginSpans?.();
    if (ctx.drawingAxisSpans === false || !ctx.drawingRenderer || !ctx.crosshairHandler) return;
    for (const span of ctx.drawingRenderer.axisSpans(ctx.viewport)) {
      ctx.crosshairHandler.renderSpan(c, span, ctx.viewport, ctx.theme, ctx.data, ctx.timeAxisY, ctx.timeAxis?.labelColumns(), ctx.priceAxis?.labelRows());
    }
  }

  /** The backgrounds of the indicators over the prices: the backmost of what is drawn on the plot. */
  private backgroundSteps(ctx: RenderContext): DrawStep[] {
    return ctx.indicatorEngine?.overlayDraws(ctx.viewport, ctx.leftViewport ?? undefined, 'background') ?? [];
  }

  /** What goes under the bars, in Canvas 2D's order: indicators' backgrounds, the depth heatmap, then with a profile, volume and the profiles. */
  protected underSteps(ctx: RenderContext): DrawStep[] {
    const { viewport, theme, data } = ctx;
    const steps: DrawStep[] = [...this.backgroundSteps(ctx)];
    if (ctx.depthHeatmap?.isVisible()) steps.push((c) => ctx.depthHeatmap!.render(c, viewport, theme));
    if (ctx.volumeProfile?.isVisible() || ctx.marketProfile?.isVisible()) {
      if (ctx.volumeRenderer?.isVisible()) steps.push((c) => ctx.volumeRenderer!.render(c, data, viewport, theme));
      if (ctx.volumeProfile?.isVisible()) steps.push((c) => ctx.volumeProfile!.render(c, data, viewport, theme, profileDraw(ctx)));
      if (ctx.marketProfile?.isVisible()) steps.push((c) => ctx.marketProfile!.render(c, data, viewport, theme));
    }
    return steps;
  }

  /** The background: grid, session shading and breaks, watermark. */
  protected renderBackground(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    const { viewport, theme, data } = ctx;
    if (ctx.gridRenderer?.isVisible()) ctx.gridRenderer.render(c, viewport, theme, gridMarks(ctx));
    ctx.sessionShading?.render(c, data, viewport, theme);
    ctx.sessionBreaks?.renderLines(c, viewport, theme, data);
    ctx.watermark?.render(c, viewport, theme);
  }

  /** Run `draw` clipped to the main plot. */
  protected inPlot(c: CanvasRenderingContext2D, viewport: ViewportState, draw: () => void): void {
    c.save();
    c.beginPath();
    c.rect(viewport.chartRect.x, viewport.chartRect.y, viewport.chartRect.width, viewport.chartRect.height);
    c.clip();
    draw();
    c.restore();
  }

  /**
   * Pointer-tied visuals only — crosshair, its axis pills, the legend (it
   * shows the hovered bar), bar countdown, measure ruler, selection box.
   * A hover redraws just this thin layer, never the scene underneath.
   */
  protected renderTop(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    const { viewport, theme, data } = ctx;

    // The drawing under the pointer glows here, under the crosshair: crossing drawings repaints only this layer.
    ctx.drawingRenderer?.renderHover(c, viewport, theme);
    ctx.measureOverlay?.render(c, viewport, theme);
    ctx.selectionBoxOverlay?.render(c, viewport, theme);
    ctx.crosshairHandler?.render(c, viewport, theme);
    ctx.depthReadout?.render(c, viewport, theme, ctx.crosshairHandler?.getPosition() ?? null);
    // Overlay plugins sit above the crosshair and repaint with it, as they did
    // when every pointer move repainted the overlay layer.
    ctx.renderOverlayPlugins?.(c, 'overlay');
    this.renderPanelCrosshair(c, ctx);
    // The countdown under the last-price tag, then the crosshair's pills over it and the static labels.
    ctx.barCountdown?.render(c, viewport, theme, data, ctx.currentPriceLine?.getTag() ?? null);
    ctx.crosshairHandler?.renderAxisLabels(c, viewport, theme, data, ctx.timeAxisY, ctx.priceAxis?.labelRows(), ctx.timeAxis?.labelColumns());
    ctx.priceAxisAddButton?.render(c, viewport, theme, ctx.crosshairHandler?.getPosition() ?? null);
    this.renderLegend(c, ctx);
    ctx.chartMarkManager?.renderHover(c, viewport, theme);
    ctx.renderOverlayPlugins?.(c, 'ui');
    this.renderPanelHoverValues(c, ctx);
  }

  /**
   * The legend, cut around the trading tags: it is drawn on the layer above
   * them, and a tag on a line near the top would lie under its rows, its
   * buttons with it.
   */
  private renderLegend(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    if (!ctx.chartLegend) return;
    const { viewport, theme, data } = ctx;
    const tags = ctx.tradingRenderer?.tagRects() ?? [];
    if (tags.length === 0) {
      ctx.chartLegend.render(c, viewport, theme, data);
      return;
    }
    const { x, y, width, height } = viewport.chartRect;
    c.save();
    try {
      // The plot less each tag, one clip a tag: clips meet, so where tags
      // overlap stays out too, as one even-odd path would not leave it.
      for (const tag of tags) {
        c.beginPath();
        c.rect(x, y, width, height);
        c.rect(tag.x, tag.y, tag.width, tag.height);
        c.clip('evenodd');
      }
      ctx.chartLegend.render(c, viewport, theme, data);
    } finally {
      c.restore();
    }
  }

  /** Each pane's drawing as steps: its background, then its levels and indicators. */
  private paneSteps(ctx: RenderContext): PaneSteps[] {
    const { theme, panels } = ctx;
    const indicatorEngine = ctx.indicatorEngine;
    if (!indicatorEngine || panels.length === 0) return [];
    const out: PaneSteps[] = [];
    for (const panel of panels) {
      const { rect, viewport } = panel;
      if (rect.width <= 0 || rect.height <= 0) continue;
      const ids = panel.members?.length ? [panel.instanceId, ...panel.members] : [panel.instanceId];
      // Backgrounds behind the levels and the lines.
      const steps: DrawStep[] = ids.map((id) => (c: CanvasRenderingContext2D) => indicatorEngine.renderPanel(c, id, viewport, 'background'));
      for (const id of ids) {
        // Not drawn (switched off, or not on this interval): its levels go with it.
        const levels = indicatorEngine.isShown(id) ? indicatorEngine.getLevels(id) : [];
        const looks = indicatorEngine.getLevelLooks(id);
        if (levels.length > 0) steps.push((c) => this.renderLevels(c, levels, viewport, theme, looks));
      }
      for (const id of ids) steps.push((c) => indicatorEngine.renderPanel(c, id, viewport));
      out.push({
        id: panel.instanceId,
        rect,
        inner: { x: rect.x, y: rect.y + PANEL_HEADER_HEIGHT, width: rect.width, height: rect.height - PANEL_HEADER_HEIGHT },
        background: (c) => {
          c.fillStyle = panel.style?.background ?? theme.style?.panes.background ?? theme.background;
          c.fillRect(rect.x, rect.y, rect.width, rect.height);
        },
        steps,
        tables: (c) => indicatorEngine.renderPanelTables(c, ids, viewport),
      });
    }
    return out;
  }

  /**
   * The divider under the pointer, or being dragged, under a band: where a
   * press resizes the pane. Along the divider itself, which is a top pane's
   * lower edge and a side pane's inner one, and over the pane beside it too:
   * so it is drawn after the panes and not in one's clip.
   */
  private renderLitDivider(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    const lit = ctx.litDivider;
    if (!lit) return;
    const { rect } = lit;
    c.fillStyle = withAlpha(ctx.theme.text, LIT_DIVIDER_ALPHA);
    if (lit.orientation === 'vertical') {
      c.fillRect(Math.round(rect.x + (rect.width - LIT_DIVIDER_HEIGHT) / 2), rect.y, LIT_DIVIDER_HEIGHT, rect.height);
      return;
    }
    const line = rect.y + rect.height / 2;
    // A pane that starts at the line has its bar drawn under it: the band is about the bar.
    const onBar = ctx.panels.some((p) => p.rect.y === line);
    const middle = onBar ? line + PANE_DIVIDER_HEIGHT / 2 : line;
    c.fillRect(rect.x, Math.round(middle - LIT_DIVIDER_HEIGHT / 2), rect.width, LIT_DIVIDER_HEIGHT);
  }

  /** Indicator panes: background, divider, name and the indicator itself (what the GPU didn't draw). */
  private renderPanels(c: CanvasRenderingContext2D, ctx: RenderContext, panes: readonly PaneSteps[], plan: StepPlan): void {
    const { theme } = ctx;
    const indicatorEngine = ctx.indicatorEngine;
    if (!indicatorEngine || panes.length === 0) return;

    // Cache font string once for all panels
    const panelFont = chartFont(theme, 1);
    // Build descriptor lookup once per frame — avoids O(n*m) .find() per panel
    const descMap = this.panelDescriptors(indicatorEngine);

    const paneStyles = new Map(ctx.panels.map((p) => [p.instanceId, p.style]));
    for (const pane of panes) {
      const { rect, inner } = pane;
      const gpu = plan.panes.get(pane.id);
      const own = paneStyles.get(pane.id);
      c.save();
      c.beginPath();
      c.rect(rect.x, rect.y, rect.width, rect.height);
      c.clip();

      if (!gpu?.background) pane.background(c);

      // Thick divider bar at top of panel
      c.fillStyle = own?.separator ?? theme.style?.panes.separator ?? theme.axisLine;
      // On whole device pixels, top and bottom: at 125% or 150% its edges would be soft.
      const bar = crispY(c, rect.y + PANE_DIVIDER_HEIGHT / 2, PANE_DIVIDER_HEIGHT);
      c.fillRect(rect.x, bar.y - bar.width / 2, rect.width, bar.width);

      // Panel indicator name in header area
      c.fillStyle = theme.style?.panes.title ?? theme.textSecondary;
      c.font = panelFont;
      c.textBaseline = 'top';
      c.textAlign = 'left';
      const desc = descMap.get(pane.id);
      if (desc && ctx.paneTitles !== false) c.fillText(desc.descriptor.name, rect.x + 6, rect.y + 6);

      // Clip indicator rendering to below the header
      c.save();
      c.beginPath();
      c.rect(inner.x, inner.y, inner.width, inner.height);
      c.clip();
      gpu?.text?.drawText(c);
      for (const step of gpu ? gpu.rest : pane.steps) step(c);
      pane.tables(c);
      c.restore();

      c.restore();
    }
  }

  /**
   * The price axis's fixed tags (the last price with its countdown, the
   * high/low and bid/ask lines, the day's limits, positions and orders) and
   * where each is drawn. With `alignAxisLabels` on, they are moved apart so
   * none covers another, the last price's staying on its line; off, each is
   * on its line, orders and positions spread among themselves as before.
   */
  private axisTagPlan(ctx: RenderContext): AxisTagPlan {
    const { viewport, data } = ctx;
    const { chartRect } = viewport;
    const onPlot = (y: number) => y >= chartRect.y && y <= chartRect.y + chartRect.height;
    const boxes: (AxisTagBox & { source: 'last' | 'quote' | 'limit' | 'trading'; key: number | PriceLineKind })[] = [];
    const last = ctx.currentPriceLine?.isVisible() && ctx.theme.style?.lastPrice.visible !== false ? ctx.currentPriceLine.getPrice() : null;
    if (last !== null && last !== undefined && onPlot(priceToY(last, viewport))) {
      // The countdown's strip hangs under the tag: the tags below keep clear of it too.
      const countdown = ctx.barCountdown?.isShown(data) ? COUNTDOWN_HEIGHT : 0;
      boxes.push({ y: priceToY(last, viewport), above: LAST_TAG_HALF, below: LAST_TAG_HALF + countdown, source: 'last', key: 0 });
    }
    for (const level of ctx.priceLines?.levels(data, viewport) ?? []) {
      const y = priceToY(level.price, viewport);
      if (onPlot(y)) boxes.push({ y, above: QUOTE_TAG_HALF, below: QUOTE_TAG_HALF, source: 'quote', key: level.kind });
    }
    const limits = ctx.priceLimits ? limitLines(ctx.priceLimits) : [];
    // The last price on a limit, in that limit's colour (`lastPrice.limitColors`): the limit's own tag would be a
    // second block of the same colour with the same figure against it, so it gives way and the price is written once.
    const lastY = boxes.length > 0 && boxes[0].source === 'last' ? boxes[0].y : null;
    const lastOn = lastY !== null && ctx.theme.style?.lastPrice.limitColors ? limitIndexAt(last as number, limits) : -1;
    let covered = -1;
    limits.forEach(({ price }, i) => {
      const y = priceToY(price, viewport);
      if (!onPlot(y)) return;
      if (i === lastOn && Math.abs(y - (lastY as number)) < LAST_TAG_HALF + LIMIT_TAG_HEIGHT / 2) {
        covered = i;
        return;
      }
      boxes.push({ y, above: LIMIT_TAG_HEIGHT / 2, below: LIMIT_TAG_HEIGHT / 2, source: 'limit', key: i });
    });
    const aligned = ctx.alignAxisLabels !== false;
    if (aligned) {
      (ctx.tradingRenderer?.axisBadgeLines(viewport, ctx.theme) ?? []).forEach((y, i) => {
        boxes.push({ y, above: AXIS_LABEL_HEIGHT / 2, below: AXIS_LABEL_HEIGHT / 2, source: 'trading', key: i });
      });
    }
    const anchor = boxes.findIndex((b) => b.source === 'last');
    const bounds = { top: chartRect.y, bottom: chartRect.y + chartRect.height };
    const at = aligned ? alignAxisTags(boxes, anchor >= 0 ? anchor : null, bounds) : boxes.map((b) => b.y);

    const plan: AxisTagPlan = { fixed: [], quote: new Map(), limits: [], trading: aligned ? [] : undefined };
    boxes.forEach((b, i) => {
      // One pushed off the plot (NaN) is left out: there is nothing for the others to keep clear of.
      if (!Number.isNaN(at[i])) plan.fixed.push({ y: at[i] + (b.below - b.above) / 2, half: (b.above + b.below) / 2 });
      if (b.source === 'quote') plan.quote.set(b.key as PriceLineKind, at[i]);
      else if (b.source === 'limit') plan.limits[b.key as number] = at[i];
      else if (b.source === 'trading') plan.trading![b.key as number] = at[i];
    });
    // Left out, as a tag pushed off the plot is: its line and its name stay.
    if (covered >= 0) plan.limits[covered] = Number.NaN;
    if (!aligned) {
      for (const y of ctx.tradingRenderer?.axisTagYs(viewport, ctx.theme) ?? []) {
        if (onPlot(y)) plan.fixed.push({ y, half: AXIS_LABEL_HEIGHT / 2 });
      }
    }
    return plan;
  }

  /** Overlay indicators' latest values as tags on the price axis, clear of the fixed tags. */
  private overlayValueTags(ctx: RenderContext, fixed: readonly FixedAxisTag[]): AxisValueLabel[] {
    const values = ctx.indicatorEngine?.getLatestOverlayValues();
    if (!values?.length) return [];
    const { viewport } = ctx;
    const { chartRect } = viewport;
    const locale = ctx.numberLocale ?? 'en-US';
    // On a percent or indexed scale, as the scale reads (and pane tags already do), not a price.
    const relative = (viewport.scaleMode === 'percentage' || viewport.scaleMode === 'indexedTo100') && viewport.scaleBaseline;
    // In the decimals the last price's tag has: two would write an average of 1.0834 as 1.08.
    const decimals = viewport.pricePrecision ?? autoPricePrecision(viewport.priceRange.min, viewport.priceRange.max);
    const format = relative
      ? (v: number) => priceScaleText(v, viewport, 2, locale)
      : ctx.formatPrice ?? ((v: number) => formatPrice(v, decimals, locale));
    const labels: AxisValueLabel[] = values.map((v) => ({ y: priceToY(v.value, viewport), text: format(v.value), color: v.color }));
    return layoutAxisValueLabels(labels, { top: chartRect.y, bottom: chartRect.y + chartRect.height }, fixed);
  }

  /**
   * The compare lines' step of the plot: on the price scale, those on a
   * scale of their own on the left scale when they have it (`compareViewport`).
   */
  private compareStep(lines: CompareRenderer, data: DataSeries, viewport: ViewportState, theme: Theme, own: ViewportState | null): DrawStep {
    return own
      ? (s) => lines.render(s, data, viewport, theme, own)
      : (s) => lines.render(s, data, viewport, theme);
  }

  /**
   * Tags on the left axis, placed so none covers another: left-scale
   * overlays' latest values (where value tags are on; another symbol's line
   * always), and the latest close of each compare line on that scale, which
   * the scale is there to read.
   */
  private leftValueTags(ctx: RenderContext, left: ViewportState, data: DataSeries): AxisValueLabel[] {
    // Another symbol's line on it is tagged as a compare line is, with the overlays' tags off too.
    const overlays = ctx.indicatorEngine?.getLatestOverlayValues('left', ctx.indicatorValueLabels === false) ?? [];
    const lines = ctx.compareRenderer;
    const compares = lines && ctx.compareViewport && data.length > 0
      ? lines.valuesAt(data, ctx.viewport, data.length - 1)
        .filter((v) => v.visible && v.close !== null && lines.onOwnScale(v.id))
        .map((v) => ({ value: v.close!, color: v.color }))
      : [];
    const values = [...overlays, ...compares];
    if (values.length === 0) return [];
    const { chartRect } = left;
    // Its own precision: volume-like values don't take the price's decimals.
    const precision = autoPricePrecision(left.priceRange.min, left.priceRange.max);
    const locale = ctx.numberLocale ?? 'en-US';
    const labels: AxisValueLabel[] = values.map((v) => ({
      y: priceToY(v.value, left), text: formatPrice(v.value, precision, locale), color: v.color,
    }));
    return layoutAxisValueLabels(labels, { top: chartRect.y, bottom: chartRect.y + chartRect.height });
  }

  /** An indicator's reference levels (RSI 30 / 70): faint dashed lines across its pane, under the plots. */
  private renderLevels(c: CanvasRenderingContext2D, levels: readonly number[], viewport: ViewportState, theme: Theme, looks?: readonly IndicatorLevelLook[]): void {
    if (levels.length === 0) return;
    const { chartRect } = viewport;
    for (const stroke of levelStrokes(levels, looks, theme)) {
      c.save();
      c.strokeStyle = stroke.color;
      c.globalAlpha = stroke.alpha;
      c.setLineDash(stroke.dash);
      c.beginPath();
      for (const level of stroke.prices) {
        const y = Math.round(priceToY(level, viewport)) + 0.5;
        // The line sets the pen's width as it is added, and lies on whole pixels at any width.
        hLine(c, chartRect.x, chartRect.x + chartRect.width, y, stroke.width);
      }
      c.stroke();
      c.restore();
    }
  }

  /** Panel Y-axes: axis line, ticks and value labels. */
  private renderPanelAxes(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    const { theme } = ctx;
    const locale = ctx.numberLocale ?? 'en-US';
    const panelFont = `${theme.font.sizeSmall}px ${theme.font.family}`;

    for (const panel of ctx.panels) {
      const pv = panel.viewport;
      const pr = panel.rect;
      const { min, max } = pv.priceRange;
      // A pane folded to its header has no room for a scale.
      const scale = pr.height > 0 ? panelScale(pv) : null;
      if (!scale) continue;

      const axisX = pr.x + pr.width;
      const insetRect = pv.chartRect; // already inset by header
      // A pane's value scale looks as the price scale does.
      const axisLine = theme.style?.axis.price.line ?? theme.axisLine;
      const axisText = theme.style?.axis.price.text ?? theme.axisLabel;

      c.strokeStyle = axisLine;
      c.lineWidth = 1;
      c.beginPath();
      vLine(c, axisX + 0.5, pr.y, pr.y + pr.height);
      c.stroke();

      const { step, precision } = scale;

      c.font = panelFont;
      c.textBaseline = 'middle';
      c.textAlign = 'left';

      // Half a label's height: one whose text would run past the pane's edge, over its border and
      // the pane beside it (RSI's "0", a correlation's "−1.0"), is not written.
      const half = theme.font.sizeSmall / 2 + 1;
      const tags = this.paneValueTags(ctx, panel, locale);
      for (const val of stepTicks(min, max, step)) {
        const y = priceToY(val, pv);
        if (y < insetRect.y || y > insetRect.y + insetRect.height) continue;
        if (y - half < pr.y || y + half > pr.y + pr.height) continue;
        // Nor one a tag would half cover.
        if (tags.some((tag) => Math.abs(tag.y - y) < AXIS_LABEL_HEIGHT / 2 + half)) continue;
        c.fillStyle = axisText;
        // Where the chart's own scale writes its labels, and every tag on the axis its price.
        c.fillText(priceScaleText(val, pv, precision, locale), axisX + 1 + AXIS_TAG_TEXT_INSET, y);
      }

      // An outlined tag is on the pane's own ground, where the pane has one.
      drawAxisValueLabels(c, tags, axisX, ctx.viewport.priceAxisWidth ?? PRICE_AXIS_WIDTH, theme,
        panel.style?.background ?? theme.style?.panes.background ?? theme.background);
    }
  }

  /** The tags of a pane's latest values, where they stand on its axis. */
  private paneValueTags(ctx: RenderContext, panel: PanelRenderInfo, locale: string): AxisValueLabel[] {
    if (ctx.indicatorValueLabels === false) return [];
    const pv = panel.viewport;
    const labels = [panel.instanceId, ...(panel.members ?? [])]
      .flatMap((id) => ctx.indicatorEngine?.getLatestValues(id) ?? [])
      // On a percent pane, in percent like its scale.
      .map((v) => ({ y: priceToY(v.value, pv), text: panelTagText(v.value, pv, locale), color: v.color }));
    return layoutAxisValueLabels(labels, { top: pv.chartRect.y, bottom: pv.chartRect.y + pv.chartRect.height });
  }

  /** Crosshair lines inside the hovered indicator pane. */
  private renderPanelCrosshair(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    const cursorPos = ctx.crosshairHandler?.getPosition();
    // A hidden crosshair, or the arrow cursor, draws no lines in the panes either.
    if (!cursorPos || ctx.panels.length === 0 || !ctx.crosshairHandler?.drawsLines()) return;
    const { theme } = ctx;
    for (const panel of ctx.panels) {
      const pr = panel.rect;
      if (cursorPos.x < pr.x || cursorPos.x > pr.x + pr.width || cursorPos.y < pr.y || cursorPos.y > pr.y + pr.height) {
        continue;
      }
      const pv = panel.viewport;
      // Folded to its header: nothing to point at.
      if (pv.chartRect.height < MIN_PANE_PLOT_HEIGHT) continue;
      // Vertical line (synced with main chart bar snapping)
      const barIdx = xToBarIndex(cursorPos.x, pv);
      const snappedIdx = Math.max(0, Math.min((ctx.data?.length ?? 1) - 1, Math.round(barIdx)));
      const cx = barIndexToX(snappedIdx, pv);

      const looks = crosshairLooks(theme);
      c.save();
      c.beginPath();
      c.rect(pr.x, pr.y, pr.width, pr.height);
      c.clip();
      if (looks.vertical.visible) {
        c.setLineDash(lineDash(looks.vertical.style, [4, 4], looks.vertical.width));
        c.strokeStyle = looks.vertical.color;
        const column = crispX(c, cx, looks.vertical.width);
        c.lineWidth = column.width;
        c.beginPath();
        c.moveTo(column.x, pr.y);
        c.lineTo(column.x, pr.y + pr.height);
        c.stroke();
      }
      if (looks.horizontal.visible) {
        c.setLineDash(lineDash(looks.horizontal.style, [4, 4], looks.horizontal.width));
        c.strokeStyle = looks.horizontal.color;
        const row = crispY(c, cursorPos.y, looks.horizontal.width);
        c.lineWidth = row.width;
        c.beginPath();
        c.moveTo(pr.x, row.y);
        c.lineTo(pr.x + pr.width, row.y);
        c.stroke();
      }
      c.setLineDash([]);
      c.restore();
      break;
    }
  }

  /** Crosshair value badge on a pane's axis and the hovered bar's values in each pane header. */
  private renderPanelHoverValues(c: CanvasRenderingContext2D, ctx: RenderContext): void {
    const cursorPos = ctx.crosshairHandler?.getPosition();
    const indicatorEngine = ctx.indicatorEngine;
    if (!cursorPos || ctx.panels.length === 0) return;
    const { theme, viewport, data } = ctx;
    const locale = ctx.numberLocale ?? 'en-US';
    const panelFont = `${theme.font.sizeSmall}px ${theme.font.family}`;
    const descMap = indicatorEngine ? this.panelDescriptors(indicatorEngine) : null;

    for (const panel of ctx.panels) {
      const pv = panel.viewport;
      const pr = panel.rect;
      const scale = pr.height > 0 ? panelScale(pv) : null;
      if (!scale) continue;
      const axisX = pr.x + pr.width;
      const { precision } = scale;

      // The pane's price at the pointer, as the main chart's axis has it: not while the crosshair is hidden.
      const badge = ctx.crosshairHandler?.getMode() !== 'hidden';
      if (badge && cursorPos.x >= pr.x && cursorPos.x <= pr.x + pr.width && cursorPos.y >= pr.y && cursorPos.y <= pr.y + pr.height) {
        const valText = priceScaleText(yToPrice(cursorPos.y, pv), pv, precision, locale);
        c.font = axisFigureFont(theme.font.sizeSmall, theme.font.family);
        const badgeW = (viewport.priceAxisWidth ?? PRICE_AXIS_WIDTH) - 2;
        const looks = crosshairLooks(theme);
        c.fillStyle = looks.labelBackground;
        fillTag(c, axisX + 1, cursorPos.y - PANE_BADGE_HEIGHT / 2, badgeW, PANE_BADGE_HEIGHT, theme);
        c.fillStyle = looks.labelText;
        c.textBaseline = 'middle';
        c.textAlign = 'left';
        c.fillText(valText, axisX + 1 + AXIS_TAG_TEXT_INSET, cursorPos.y);
      }

      // The values at the cursor go in the header, unless the host shows them itself.
      if (!indicatorEngine || ctx.paneTitles === false || !indicatorEngine.isShown(panel.instanceId)) continue;
      const snappedIdx = Math.max(0, Math.min((data?.length ?? 1) - 1, Math.round(xToBarIndex(cursorPos.x, pv))));
      const output = indicatorEngine.peekOutput(panel.instanceId);
      const val = output?.series && snappedIdx < output.series.length ? output.series[snappedIdx] : null;
      if (!val) continue;
      const desc = descMap?.get(panel.instanceId);
      const plots = desc?.descriptor.plots;
      const parts: string[] = [];
      if (plots) {
        for (const plot of valuePlots(plots)) {
          const v = val[plot.key];
          if (v !== undefined && Number.isFinite(v)) parts.push(`${plot.title} ${priceScaleText(v, pv, precision, locale)}`);
        }
      } else {
        for (const key in val) {
          const v = val[key];
          if (v !== undefined) parts.push(`${key}: ${v.toFixed(precision)}`);
        }
      }
      if (parts.length === 0) continue;
      c.font = panelFont;
      const nameWidth = desc ? c.measureText(desc.descriptor.name).width + 14 : 10;
      c.fillStyle = theme.textSecondary;
      c.textBaseline = 'top';
      c.textAlign = 'left';
      c.fillText(parts.join('  '), pr.x + nameWidth, pr.y + 6);
    }
  }

  private panelDescriptors(indicatorEngine: IndicatorEngine): Map<string, ReturnType<IndicatorEngine['getPanelIndicators']>[number]> {
    const map = new Map<string, ReturnType<IndicatorEngine['getPanelIndicators']>[number]>();
    for (const d of indicatorEngine.getPanelIndicators()) map.set(d.instanceId, d);
    return map;
  }

  /**
   * The day's limits as lines across the plot, each named and priced, with a
   * tag on the axis. Prices read as the chart writes them (`format`, else the
   * market's decimals and the number locale on the viewport).
   */
  private renderPriceLimits(
    ctx: CanvasRenderingContext2D,
    viewport: ViewportState,
    theme: Theme,
    limits: PriceLimits,
    format?: (price: number) => string,
    tagAt: readonly (number | undefined)[] = [],
  ): void {
    const { chartRect } = viewport;
    const text = format ?? ((price: number) => priceTagText(price, viewport, viewport.pricePrecision ?? LIMIT_DECIMALS));

    const boldFont = chartFont(theme, 2, 'bold');
    // The tag's figure stays inside the tag, which the axis's other tags are placed around at its height.
    const normalFont = chartFont(theme, 0, '', LIMIT_TAG_HEIGHT);

    limitLines(limits, theme).forEach(({ price, color, label }, i) => {
      const y = priceToY(price, viewport);
      if (y < chartRect.y || y > chartRect.y + chartRect.height) return;

      ctx.setLineDash([8, 4]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      hLine(ctx, chartRect.x, chartRect.x + chartRect.width, Math.round(y) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      // Label
      ctx.font = boldFont;
      ctx.fillStyle = color;
      ctx.textBaseline = 'bottom';
      ctx.textAlign = 'left';
      ctx.fillText(`${label} ${text(price)}`, chartRect.x + 4, y - 2);

      // Axis badge, where the axis's tags were placed together (`axisTagPlan`): the scale's labels give way.
      const tagY = tagAt[i] ?? y;
      // Pushed off the plot by the other tags: the line and its name stay, the tag is left out.
      if (Number.isNaN(tagY)) return;
      const axisX = chartRect.x + chartRect.width + 1;
      // As every filled tag on the axis: a shade deeper where no ink would read on the colour given.
      const fill = tagFill(color);
      ctx.fillStyle = fill;
      fillTag(ctx, axisX, tagY - LIMIT_TAG_HEIGHT / 2, (viewport.priceAxisWidth ?? PRICE_AXIS_WIDTH) - 2, LIMIT_TAG_HEIGHT, theme);
      // The theme's own two inks (a paper look's are not black and white), picked as every filled tag's ink is: the
      // dark one on the bright fills. Where the theme's would not read on the fill, the tag's own ink.
      const own = theme.background && theme.text ? themeInkOn(fill, theme.background, theme.text) : null;
      ctx.fillStyle = own !== null && (contrastRatio(own, fill) ?? 0) >= LIMIT_INK_CONTRAST ? own : labelTextColor(fill);
      ctx.font = normalFont;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(text(price), axisX + AXIS_TAG_TEXT_INSET, tagY);
    });
  }
}

/**
 * A chart's canvases on the page and the loop that draws them: the scene and
 * what follows the pointer on a canvas each, sized to their container, with
 * a GPU under them when one is attached.
 */
export class RenderEngine extends FrameRenderer {
  readonly layerManager: LayerManager;
  readonly renderLoop: RenderLoop;
  readonly dprManager: DPRManager;
  private renderCtx: RenderContext | null = null;

  // Cached canvas references — avoid a lookup per frame
  private sceneLayer: CanvasLayer | undefined;
  private topLayer: CanvasLayer | undefined;
  /** The GPU renderer under the scene. */
  private gpu: GpuRenderer | null = null;
  /** A GPU whose context was lost, kept for when it comes back. */
  private lostGpu: GpuRenderer | null = null;
  /** The first bars coming in, until they have (`setEntrance`). */
  private entrance: Entrance | null = null;

  /** Called when the GPU context is lost and the engine has gone back to Canvas 2D. */
  onGpuLost: (() => void) | null = null;
  /** Called when the lost context came back and the engine draws with the GPU again. */
  onGpuRestored: (() => void) | null = null;

  /**
   * Optional hook fired AFTER the canvas layers have been resized in
   * response to a container resize. The Chart class uses this to push the
   * new dimensions into its viewport + layout manager — without it, the
   * viewport keeps a stale chartRect forever and `scrollToEnd` / panning
   * compute against the wrong width.
   */
  onContainerResize: ((size: Size) => void) | null = null;

  /** `maxPixelRatio`: the highest device pixel ratio the canvases are drawn at (see `DEFAULT_MAX_PIXEL_RATIO`). */
  constructor(container: HTMLElement, maxPixelRatio?: number) {
    super();
    this.layerManager = new LayerManager(container);
    this.renderLoop = new RenderLoop();
    this.dprManager = new DPRManager(container, maxPixelRatio);

    this.layerManager.createLayers();
    this.cacheLayerRefs();

    this.renderLoop.setCallback((dirtyLayers) => {
      this.render(dirtyLayers);
      // Here and not in `render`: a screenshot's frame, drawn while the chart is off screen, isn't one anyone sees.
      this.playEntrance();
    });

    this.dprManager.onResize((size, dpr) => {
      this.layerManager.resize(size, dpr, this.dprManager.getDeviceSize());
      this.renderLoop.markAllDirty();
      // Notify the Chart so it can update viewport.chartRect + layout.
      // Without this, container resizes leave the viewport's idea of width
      // stuck at whatever it was at construction time.
      this.onContainerResize?.(size);
    });

    const size = this.dprManager.getContainerSize();
    const dpr = this.dprManager.getDpr();
    this.layerManager.resize(size, dpr, this.dprManager.getDeviceSize());
  }

  private cacheLayerRefs(): void {
    this.sceneLayer = this.layerManager.getLayer(LayerType.Main);
    this.topLayer = this.layerManager.getLayer(LayerType.Hover);
  }

  setRenderContext(ctx: RenderContext): void {
    this.renderCtx = ctx;
  }

  /** Draw bars and volume with `gpu`, on its canvas under the scene. */
  attachGpu(gpu: GpuRenderer): void {
    this.detachGpu();
    this.placeGpu(gpu);
    // Lost: Canvas 2D, keeping the GPU for when its context comes back.
    gpu.onLost(() => {
      if (this.gpu !== gpu) return;
      this.gpu = null;
      this.lostGpu = gpu;
      this.layerManager.detachGpu();
      this.renderLoop.markAllDirty();
      this.onGpuLost?.();
    });
    gpu.onRestored?.(() => {
      if (this.lostGpu !== gpu) return;
      this.lostGpu = null;
      this.placeGpu(gpu);
      this.onGpuRestored?.();
    });
  }

  private placeGpu(gpu: GpuRenderer): void {
    this.gpu = gpu;
    this.layerManager.attachGpu(gpu.canvas);
    this.renderLoop.markAllDirty();
  }

  /** Back to Canvas 2D for everything. */
  detachGpu(): void {
    const gpu = this.gpu ?? this.lostGpu;
    if (!gpu) return;
    this.gpu = null;
    this.lostGpu = null;
    this.layerManager.detachGpu();
    gpu.destroy();
    this.renderLoop.markAllDirty();
  }

  /** Draw every layer now, synchronously (a screenshot reads the GPU canvas before the browser clears it). */
  renderNow(): void {
    this.render(new Set([LayerType.Main, LayerType.Hover]));
  }

  /** The GPU renderer in use, if any. */
  getGpu(): GpuRenderer | null {
    return this.gpu;
  }

  start(): void {
    this.renderLoop.start();
  }

  /** Bring the first bars drawn in from left to right (see `Entrance`): said before the chart has any. */
  setEntrance(on: boolean): void {
    this.entrance?.stop();
    this.entrance = on ? new Entrance() : null;
  }

  /** The canvases the plots are on open together; the top one, with the legend and the crosshair, is left whole. */
  private playEntrance(): void {
    const ctx = this.renderCtx;
    if (!this.entrance || !ctx || ctx.data.length === 0) return;
    const { x, y, width, height } = ctx.viewport.chartRect;
    if (!(width > 0) || !(height > 0)) return;
    const bottom = Math.max(y + height, ...ctx.panels.map((p) => p.rect.y + p.rect.height));
    const plots = this.layerManager.ownCanvases().filter((c) => c !== this.topLayer?.canvas);
    if (!this.entrance.play(plots, { x, y, width, height: bottom - y })) this.entrance = null;
  }

  stop(): void {
    this.renderLoop.stop();
  }

  requestRender(layer?: LayerType): void {
    if (layer !== undefined) {
      this.renderLoop.markDirty(layer);
    } else {
      this.renderLoop.markAllDirty();
    }
  }

  private render(dirtyLayers: ReadonlySet<LayerType>): void {
    const ctx = this.renderCtx;
    if (!ctx) return;

    // Skip rendering if viewport has zero dimensions
    const { chartRect } = ctx.viewport;
    if (chartRect.width <= 0 || chartRect.height <= 0) return;

    // Anything except a hover-only change redraws the scene. The top canvas
    // always follows: it is nearly empty, and what it shows (legend values,
    // crosshair pills) can depend on any of it.
    let sceneDirty = false;
    for (const layer of dirtyLayers) {
      if (layer !== LayerType.Hover) { sceneDirty = true; break; }
    }
    if (sceneDirty && this.sceneLayer) {
      this.sceneLayer.clear();
      this.renderScene(this.sceneLayer.ctx, ctx, this.gpu);
    }
    if (this.topLayer) {
      this.topLayer.clear();
      this.renderTop(this.topLayer.ctx, ctx);
    }
  }

  /**
   * The frame as it is now, on a context of the caller's (`drawFrame`): for
   * a picture of it at another size than the screen's. Neither the chart's
   * own canvases nor its GPU are touched, and no frame is asked for.
   */
  renderTo(c: CanvasRenderingContext2D): void {
    if (this.renderCtx) this.drawFrame(c, this.renderCtx);
  }

  /**
   * With a GPU: the grid, session shading, break lines, bars and volume on
   * the GPU, then what was recorded of the plot and panes. What goes under
   * the bars (a depth heatmap, volume profiles, with volume under them as in
   * Canvas 2D) is recorded to go under them too. A watermark needs Canvas
   * 2D, and so does what goes under the bars when the GPU can't take all of
   * it: then the whole background goes on a 2D canvas under the GPU's,
   * there only while needed.
   */
  protected override renderGpu(
    gpu: GpuRenderer,
    ctx: RenderContext,
    scene: CanvasRenderingContext2D,
    plot: DrawStep[],
    panes: readonly PaneSteps[],
  ): { drawn: GpuDrawn; plan: StepPlan } {
    const { viewport, theme, data } = ctx;
    const dpr = this.layerManager.getDpr();
    const underSteps = this.underSteps(ctx);
    // Text under the bars (a market profile's readout, its letters) needs a
    // 2D canvas under them: then all of it goes there, unrecorded.
    const underText = !!(ctx.marketProfile?.isVisible() && ctx.marketProfile.drawsText());
    const under = underSteps.length > 0 && !underText ? recordAll(gpu.recorder?.(dpr, scene) ?? null, viewport.chartRect, underSteps) : null;
    const underOnBack = underSteps.length > 0 && !under;
    // What the GPU can draw of the plot and panes, recorded before it draws.
    const recorder = gpu.recorder?.(dpr, scene) ?? null;
    const recorded = recorder ? recordSteps(recorder, viewport.chartRect, plot, panes) : canvasPlan(plot);
    const profiles = !!(ctx.volumeProfile?.isVisible() || ctx.marketProfile?.isVisible());
    // A grid the GPU can't draw as it looks (dashed, wider, two colours) takes the background to Canvas 2D.
    const gridOn2d = !!ctx.gridRenderer?.isVisible() && !gridFitsGpu(theme);
    const background: GpuBackground | null = ctx.watermark?.isVisible() || underOnBack || gridOn2d ? null : {
      grid: ctx.gridRenderer?.isVisible() ?? false,
      marks: ctx.gridRenderer?.isVisible() ? gridMarks(ctx) : undefined,
      rects: [...(ctx.sessionShading?.rects(data, viewport, theme) ?? []), ...(ctx.sessionBreaks?.lineRects(viewport, theme, data) ?? [])],
    };
    // With a profile, volume goes under it, among the steps under the bars.
    const volume = ctx.volumeRenderer?.isVisible() && !profiles ? { heightRatio: ctx.volumeRenderer.getHeightRatio() } : null;
    const drawn = gpu.render({
      data, viewport, theme,
      // The ratio the canvases are sized for, which may trail the screen's.
      dpr,
      candles: ctx.chartRenderer instanceof CandlestickRenderer,
      volume, background, under, recorded: recorder,
      seriesRevision: ctx.seriesRevision,
    });
    const plan = drawn.recorded ? recorded : canvasPlan(plot);
    const result = { drawn: { ...drawn, volume: drawn.volume || profiles }, plan };
    const backgroundDrawn = background !== null && !!drawn.background;
    const backSteps = under !== null && drawn.under ? [] : underSteps;
    if (backgroundDrawn && backSteps.length === 0) {
      this.layerManager.dropBackLayer();
      return result;
    }
    this.renderBackCanvas(ctx, backSteps, !backgroundDrawn);
    return result;
  }

  /** The 2D canvas under the GPU's: the background unless the GPU drew it, then `under` (clipped to the plot). */
  private renderBackCanvas(ctx: RenderContext, under: readonly DrawStep[], background: boolean): void {
    const back = this.layerManager.backLayer();
    if (!back) return;
    back.clear();
    if (background) this.renderBackground(back.ctx, ctx);
    if (under.length > 0) this.inPlot(back.ctx, ctx.viewport, () => under.forEach((step) => step(back.ctx)));
  }

  destroy(): void {
    this.renderLoop.stop();
    this.setEntrance(false);
    this.detachGpu();
    this.dprManager.destroy();
    this.layerManager.destroy();
  }
}

/** Where the axes label, for the grid's lines: the price axis's ticks and the time axis's marks. */
function gridMarks(ctx: RenderContext): GridMarks {
  // A look that rules the time axis where a period begins, not at every label.
  const ruled = ctx.theme.style?.grid.verticalAtPeriods ? ctx.timeAxis?.periodMarks(ctx.viewport, ctx.data) : ctx.timeAxis?.marks(ctx.viewport, ctx.data);
  return {
    prices: ctx.priceAxis?.ticks(ctx.viewport),
    slots: ruled?.map((m) => m.index),
  };
}

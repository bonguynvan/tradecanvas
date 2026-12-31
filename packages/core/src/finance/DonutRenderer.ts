import type { DonutChartOptions, DonutSlice, Theme } from '@tradecanvas/commons';
import {
  LABEL_SIZE,
  LEGEND_ROW,
  canvasMeasure,
  numberFormat,
  percentFormat,
  drawLegend,
  drawTooltip,
  fitText,
  fontOf,
  layoutLegend,
  seriesColor,
  type LegendLayout,
  type Measure,
} from './chartKit.js';
import { drawEmptyText } from './emptyText.js';
import { readableText } from './colorScale.js';
import { STEP_BACK, traceRingPart } from './marks.js';

export interface SliceArc {
  label: string;
  value: number;
  /** Its part of the whole, 0–1. */
  share: number;
  /** Angles in radians, clockwise from three o'clock; the first starts at twelve. */
  start: number;
  end: number;
  color: string;
  slice: DonutSlice;
}

export interface DonutLayout {
  cx: number;
  cy: number;
  radius: number;
  inner: number;
  total: number;
  slices: SliceArc[];
  legend: LegendLayout | null;
  legendX: number;
  legendY: number;
}

const PAD = 12;
const TOP = -Math.PI / 2;
const FULL = Math.PI * 2;
/** How far past the ring the pointer still finds a slice, px. */
const HIT_REACH = 4;
/** The hole when none is asked for, as a share of the radius. */
const DEFAULT_HOLE = 0.66;
/** The rows' names and figures under or beside the ring: the shares' column needs this much more, px. */
const FIGURE_GAP = 16;
/** A legend goes beside the ring when the chart is this much wider than tall. */
const SIDE_LEGEND_RATIO = 1.4;


/** The ring and its slices, for a chart `width` × `height`. */
export function computeDonutLayout(options: DonutChartOptions, width: number, height: number, _theme: Theme, measure: Measure): DonutLayout {
  const kept = options.data.filter((s) => Number.isFinite(s.value) && s.value > 0);
  const total = kept.reduce((sum, s) => sum + s.value, 0);
  const items = kept.map((s, i) => ({ label: s.label, figure: percentFormat(options.locale)(s.value / total), color: seriesColor(i, s.color) }));
  const showLegend = options.legend !== false && kept.length > 0;
  // Beside the ring when the chart is wide and the list fits its height; else under it.
  const side = showLegend && width >= height * SIDE_LEGEND_RATIO && kept.length * LEGEND_ROW <= height - PAD * 2;
  const legendWidth = side ? Math.min(width * 0.4, Math.max(...items.map((it) => measure(it.label, LABEL_SIZE))) + Math.max(...items.map((it) => measure(it.figure, LABEL_SIZE))) + FIGURE_GAP * 2) : width - PAD * 2;
  // Beside the ring: one entry a row.
  const legend = showLegend ? layoutLegend(items, legendWidth, measure, side) : null;
  const areaW = side ? width - legendWidth - PAD * 3 : width - PAD * 2;
  const areaH = side ? height - PAD * 2 : height - PAD * 3 - (legend?.height ?? 0);
  const radius = Math.max(0, Math.min(areaW, areaH) / 2);
  const cx = PAD + areaW / 2;
  const cy = PAD + areaH / 2;
  const asked = options.innerRadius;
  const hole = Math.min(0.95, Math.max(0, asked !== undefined && Number.isFinite(asked) ? asked : DEFAULT_HOLE));

  let angle = TOP;
  const slices: SliceArc[] = kept.map((slice, i) => {
    const share = slice.value / total;
    const start = angle;
    angle += share * FULL;
    return { label: slice.label, value: slice.value, share, start, end: angle, color: seriesColor(i, slice.color), slice };
  });

  return {
    cx,
    cy,
    radius,
    inner: radius * hole,
    total,
    slices,
    legend,
    legendX: side ? width - legendWidth - PAD : PAD,
    legendY: side ? Math.max(PAD, cy - (legend?.height ?? 0) / 2) : PAD * 2 + areaH,
  };
}

/** The slice under (x, y): on the ring, not in the hole or outside. */
export function hitSlice(layout: DonutLayout, x: number, y: number): SliceArc | null {
  const dx = x - layout.cx;
  const dy = y - layout.cy;
  const dist = Math.hypot(dx, dy);
  if (dist < layout.inner || dist > layout.radius + HIT_REACH) return null;
  let a = Math.atan2(dy, dx);
  while (a < TOP) a += FULL;
  return layout.slices.find((s) => a >= s.start && a < s.end) ?? null;
}

export function renderDonut(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: DonutChartOptions,
  theme: Theme,
  pointer: { x: number; y: number } | null,
  layout: DonutLayout = computeDonutLayout(options, width, height, theme, canvasMeasure(ctx, theme)),
): DonutLayout {
  const measure = canvasMeasure(ctx, theme);
  const format = options.valueFormat ?? numberFormat(options.locale);
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);
  if (layout.slices.length === 0 && drawEmptyText(ctx, width, height, options, theme)) return layout;

  const hovered = pointer && options.crosshair !== false ? hitSlice(layout, pointer.x, pointer.y) : null;
  const { cx, cy, radius, inner } = layout;
  // The slice pointed at stays as it is, the others step back.
  ctx.save();
  for (const s of layout.slices) {
    ctx.globalAlpha = hovered && s !== hovered ? STEP_BACK : 1;
    traceRingPart(ctx, { cx, cy, inner, outer: radius, start: s.start, end: s.end });
    ctx.fillStyle = s.color;
    ctx.fill();
    // A pie's slices meet in a point: parted by a line of the ground instead.
    if (inner <= 0 && layout.slices.length > 1) {
      ctx.strokeStyle = theme.background;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();

  if (options.showLabels !== false) drawShares(ctx, layout, theme, options.locale);
  drawCenter(ctx, layout, options, theme, measure);
  if (layout.legend) drawLegend(ctx, layout.legend, layout.legendX, layout.legendY, theme);

  if (hovered && pointer) {
    drawTooltip(ctx, [
      { text: hovered.label, bold: true, color: hovered.color },
      { label: percentFormat(options.locale)(hovered.share), text: format(hovered.value) },
    ], pointer, { x: 0, y: 0, width, height }, theme);
  }
  return layout;
}

/** Each slice's share on it, where the arc has room. */
function drawShares(ctx: CanvasRenderingContext2D, layout: DonutLayout, theme: Theme, locale: string | undefined): void {
  const { cx, cy, radius, inner } = layout;
  const at = inner > 0 ? (radius + inner) / 2 : radius * 0.62;
  ctx.save();
  ctx.font = fontOf(theme, LABEL_SIZE);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const s of layout.slices) {
    const text = percentFormat(locale)(s.share);
    const arc = (s.end - s.start) * at;
    if (arc < ctx.measureText(text).width + 8 || (inner > 0 && radius - inner < LABEL_SIZE + 4)) continue;
    const mid = (s.start + s.end) / 2;
    ctx.fillStyle = readableText(s.color);
    ctx.fillText(text, cx + Math.cos(mid) * at, cy + Math.sin(mid) * at);
  }
  ctx.restore();
}

function drawCenter(ctx: CanvasRenderingContext2D, layout: DonutLayout, options: DonutChartOptions, theme: Theme, measure: Measure): void {
  if (layout.inner <= 0 || (!options.centerLabel && !options.centerValue)) return;
  const room = layout.inner * 1.6;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (options.centerValue) {
    const size = Math.max(12, Math.min(28, layout.inner * 0.42));
    ctx.font = fontOf(theme, size, '600');
    ctx.fillStyle = theme.text;
    ctx.fillText(fitText(options.centerValue, room, measure, size), layout.cx, layout.cy + (options.centerLabel ? size * 0.35 : 0));
  }
  if (options.centerLabel) {
    ctx.font = fontOf(theme, LABEL_SIZE);
    ctx.fillStyle = theme.textSecondary;
    ctx.fillText(fitText(options.centerLabel, room, measure), layout.cx, layout.cy - (options.centerValue ? LABEL_SIZE * 1.1 : 0));
  }
  ctx.restore();
}

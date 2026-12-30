import type { BarLayout } from './BarChartRenderer.js';
import type { BoxPlotLayout } from './BoxPlotRenderer.js';
import type { CounterClockLayout } from './CounterClockRenderer.js';
import type { DonutLayout } from './DonutRenderer.js';
import type { HistogramLayout } from './HistogramRenderer.js';
import type { RadarLayout } from './RadarRenderer.js';
import type { ScatterLayout } from './ScatterRenderer.js';
import type { SunburstLayout } from './SunburstRenderer.js';
import type { WaterfallLayout } from './WaterfallRenderer.js';

/*
 * A chart's marks part of the way to where they go, `share` from 0 (nothing
 * yet) to 1 (the layout as it is): what an entrance draws on its way in. The
 * axes, the labels and the scale stay where they are.
 */

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

/** Bars up, down or sideways from the zero line, a stack's all together. */
export function growBars(layout: BarLayout, share: number): BarLayout {
  const { zero } = layout;
  const bars = layout.orientation === 'horizontal'
    ? layout.bars.map((bar) => ({ ...bar, x: between(zero, bar.x, share), width: bar.width * share }))
    : layout.bars.map((bar) => ({ ...bar, y: between(zero, bar.y, share), height: bar.height * share }));
  return { ...layout, bars };
}

/** Bars up from the foot of the plot. */
export function growHistogram(layout: HistogramLayout, share: number): HistogramLayout {
  return { ...layout, bars: layout.bars.map((bar) => ({ ...bar, y: between(bar.y + bar.height, bar.y, share), height: bar.height * share })) };
}

/** Each step from the total it starts at. */
export function growWaterfall(layout: WaterfallLayout, share: number): WaterfallLayout {
  const bars = layout.bars.map((bar) => {
    const falls = bar.end < bar.start;
    return { ...bar, y: falls ? bar.y : between(bar.y + bar.height, bar.y, share), height: bar.height * share };
  });
  return { ...layout, bars };
}

/** Boxes and whiskers out from their medians. */
export function growBoxes(layout: BoxPlotLayout, share: number): BoxPlotLayout {
  const boxes = layout.boxes.map((box) => {
    const at = (y: number): number => between(box.yMedian, y, share);
    return { ...box, yMin: at(box.yMin), yQ1: at(box.yQ1), yQ3: at(box.yQ3), yMax: at(box.yMax), outliers: box.outliers.map((o) => ({ ...o, y: at(o.y) })) };
  });
  return { ...layout, boxes };
}

/** Arcs turned open from where the first one starts, clockwise. */
function openArcs<A extends { start: number; end: number }>(arcs: readonly A[], share: number): A[] {
  const from = arcs[0]?.start ?? 0;
  return arcs.map((arc) => ({ ...arc, start: between(from, arc.start, share), end: between(from, arc.end, share) }));
}

/** The ring closing clockwise from the top. */
export function growDonut(layout: DonutLayout, share: number): DonutLayout {
  return { ...layout, slices: openArcs(layout.slices, share) };
}

/** Every ring closing clockwise from the top, together. */
export function growSunburst(layout: SunburstLayout, share: number): SunburstLayout {
  return { ...layout, arcs: openArcs(layout.arcs, share) };
}

/** Shapes out from the centre. */
export function growRadar(layout: RadarLayout, share: number): RadarLayout {
  const { cx, cy } = layout;
  const shapes = layout.shapes.map((shape) => ({
    ...shape,
    points: shape.points.map((p) => ({ ...p, x: between(cx, p.x, share), y: between(cy, p.y, share) })),
  }));
  return { ...layout, shapes };
}

/** Points growing where they are. */
export function growScatter(layout: ScatterLayout, share: number): ScatterLayout {
  return { ...layout, points: layout.points.map((p) => ({ ...p, r: p.r * share })) };
}

/** The path drawn from its oldest point on. */
export function growCounterClock(layout: CounterClockLayout, share: number): CounterClockLayout {
  return { ...layout, points: layout.points.slice(0, Math.ceil(layout.points.length * share)) };
}

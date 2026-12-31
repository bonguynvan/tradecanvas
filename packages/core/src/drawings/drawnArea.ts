import type { DrawingState, Point, ScreenArea } from '@tradecanvas/commons';
import { drawingLook, handleRadius, textSize } from './drawingLook.js';

/** Room for a line's own width, its arrow heads and its handles, px: this much, and so many times the width of its line. */
const LINE_ROOM = 24;
const LINE_ROOM_PER_WIDTH = 8;
/** The longest label a tool writes of its own (a level with its price), in ems of the label size. */
const LABEL_EMS = 30;
/** No letter is wider than this, in ems: a text's room is reckoned from its length, without measuring it. */
const WIDEST_LETTER = 1.3;

/** Room around a drawing's points for its lines and handles. */
export function lineRoom(state: DrawingState): number {
  return LINE_ROOM + LINE_ROOM_PER_WIDTH * Math.max(1, state.style.lineWidth || 1) + handleRadius(state.style.lineWidth);
}

/** Room for the labels a tool writes beside its points: ratios, levels, prices, the letters of a pattern. */
export function labelRoom(): number {
  const { mark, label, letter } = drawingLook().sizes;
  return LABEL_EMS * Math.max(mark, label, letter);
}

/** Room for a text of the user's, whichever way it runs from its point: its longest line, or its lines one under another. */
export function textRoom(state: DrawingState): number {
  const own = state.style.text || state.meta?.text;
  if (typeof own !== 'string' || own.length === 0) return 0;
  let lines = 1;
  let longest = 0;
  let start = 0;
  for (let end = own.indexOf('\n'); end >= 0; end = own.indexOf('\n', start)) {
    longest = Math.max(longest, end - start);
    start = end + 1;
    lines++;
  }
  longest = Math.max(longest, own.length - start);
  return Math.max(longest, lines) * WIDEST_LETTER * textSize(state.style);
}

/** The box around `points`, `room` px wider on every side. */
export function areaAround(points: readonly Point[], room: number): ScreenArea {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const p of points) {
    // A point with no place on the scale (NaN) makes the box NaN: such a drawing is never taken for one off the plot.
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  }
  return { left: left - room, right: right + room, top: top - room, bottom: bottom + room };
}

/** Whether nothing of `area` is on `plot`. */
export function isOffPlot(area: ScreenArea, plot: { x: number; y: number; width: number; height: number }): boolean {
  return area.right < plot.x || area.left > plot.x + plot.width || area.bottom < plot.y || area.top > plot.y + plot.height;
}

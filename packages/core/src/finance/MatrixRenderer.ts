import type { MatrixCell, MatrixChartOptions, Theme } from '@tradecanvas/commons';
import { groundInk, LABEL_SIZE, NOTE_SIZE, canvasMeasure, drawTooltip, fitText, fontOf, type Measure, type Rect } from './chartKit.js';
import { drawEmptyText } from './emptyText.js';
import { CORNER, PART_GAP, fillBar } from './marks.js';
import { BAR_LABEL_SIZE, COLOR_BAR_ROOM, colorBarLabelWidth, drawColorBar, readableText, resolveColorScale, scaleColor, type ResolvedScale } from './colorScale.js';

/** Rows and columns past this many are left out: their cells would be under a pixel. */
export const MAX_MATRIX_SIZE = 200;
const PAD = 12;
const LABEL_GAP = 6;
const MAX_PITCH = 72;
/** Column names turned this far, when they don't fit across their cells. */
const TURN = Math.PI / 4;
const SIN_TURN = Math.sin(TURN);

/**
 * Pearson correlations between series, `[i][j]` for series i and j: pass
 * returns (day-on-day changes), not prices. Each pair uses the positions
 * where both have a finite value; fewer than three, or a series that never
 * moves, gives NaN. It runs on the calling thread: 200 series of 1,000
 * values take some tens of milliseconds. Colour the result with
 * `colorScale: { min: -1, max: 1 }`, so 0.5 doesn't look like 1.
 */
export function correlationMatrix(series: readonly (readonly number[])[]): number[][] {
  const n = series.length;
  const out = Array.from({ length: n }, () => new Array<number>(n).fill(Number.NaN));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const r = pearson(series[i], series[j], i === j);
      out[i][j] = r;
      out[j][i] = r;
    }
  }
  return out;
}

function pearson(a: readonly number[], b: readonly number[], same: boolean): number {
  const len = Math.min(a.length, b.length);
  let count = 0;
  let sa = 0;
  let sb = 0;
  for (let k = 0; k < len; k++) {
    if (Number.isFinite(a[k]) && Number.isFinite(b[k])) {
      count++;
      sa += a[k];
      sb += b[k];
    }
  }
  if (count < 3) return Number.NaN;
  const ma = sa / count;
  const mb = sb / count;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let k = 0; k < len; k++) {
    if (!Number.isFinite(a[k]) || !Number.isFinite(b[k])) continue;
    const da = a[k] - ma;
    const db = b[k] - mb;
    sab += da * db;
    saa += da * da;
    sbb += db * db;
  }
  if (saa === 0 || sbb === 0) return Number.NaN;
  if (same) return 1;
  return Math.max(-1, Math.min(1, sab / Math.sqrt(saa * sbb)));
}

export interface MatrixCellRect {
  x: number;
  y: number;
  /** The cell's width and height: equal unless `cellWidth` widens the columns. */
  width: number;
  height: number;
  /** The shorter of the two: the side of a square cell. */
  size: number;
  cell: MatrixCell;
  color: string;
  /** The value printed in the cell, when it fits. */
  text: string | null;
  textColor: string;
}

export interface MatrixLayout {
  cells: MatrixCellRect[];
  rowLabels: { text: string; index: number; x: number; y: number }[];
  columnLabels: { text: string; index: number; x: number; y: number; rotated: boolean }[];
  /** The whole grid, every row and column, empty cells included. */
  grid: Rect;
  /** A column's and a row's step, gap included. */
  pitchX: number;
  pitchY: number;
  /** The shorter step: the square cells' one. */
  pitch: number;
  scale: ResolvedScale;
  bar: Rect | null;
  /** Whether the diagonal is each name with itself, 1 by definition: drawn quiet. */
  itself: boolean;
  /** The cell at `[row][column]`, if one is drawn there. */
  at: (MatrixCellRect | undefined)[][];
}

const twoDecimals = (v: number) => v.toFixed(2);

function keeps(triangle: MatrixChartOptions['triangle'], square: boolean, r: number, c: number): boolean {
  if (!square || !triangle) return true;
  return triangle === 'lower' ? c <= r : c >= r;
}

/** Cells this far apart are parted by the whole gap, closer ones by a pixel. */
const WIDE_PITCH = 20;
/** The smallest a value is written in its cell, px. */
const SMALLEST_VALUE = 10;
/** The ground of a name's cell with itself, from the chart's ground towards the text. */
const ITSELF_INK = 0.07;

/** Square cells in rows and columns, named along the left and the top, for a chart `width` × `height`. */
export function computeMatrixLayout(options: MatrixChartOptions, width: number, height: number, theme: Theme, measure: Measure): MatrixLayout {
  const rows = options.rows.slice(0, MAX_MATRIX_SIZE);
  const columns = (options.columns ?? options.rows).slice(0, MAX_MATRIX_SIZE);
  const square = options.columns === undefined || (options.columns.length === options.rows.length && options.columns.every((c, i) => c === options.rows[i]));
  const finite: number[] = [];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < columns.length; c++) {
      const v = options.values[r]?.[c];
      if (Number.isFinite(v) && keeps(options.triangle, square, r, c)) finite.push(v);
    }
  }
  const scale = resolveColorScale(finite, theme, options.colorScale);
  const layout: MatrixLayout = { cells: [], rowLabels: [], columnLabels: [], grid: { x: 0, y: 0, width: 0, height: 0 }, pitchX: 0, pitchY: 0, pitch: 0, scale, bar: null, itself: false, at: [] };
  if (rows.length === 0 || columns.length === 0 || width <= 0 || height <= 0) return layout;

  const rowRoom = Math.min(width * 0.3, Math.max(...rows.map((t) => measure(t, NOTE_SIZE))));
  const colWidest = Math.max(...columns.map((t) => measure(t, NOTE_SIZE)));
  const legendRoom = options.legend === false ? 0 : COLOR_BAR_ROOM;
  const left = PAD + rowRoom + LABEL_GAP;
  const across = width - left - PAD;
  const fillAcross = across / columns.length;
  const fixedWidth = typeof options.cellWidth === 'number' && Number.isFinite(options.cellWidth) && options.cellWidth > 0 ? options.cellWidth : null;
  const wide = options.cellWidth === 'fill' || fixedWidth !== null;
  /** A row's step under names taking `top`: the square cells' in every mode, so wider columns leave the rows as they were. */
  const fitPitchY = (top: number) => Math.min(MAX_PITCH, fillAcross, (height - top - PAD - legendRoom) / rows.length);
  /** A column's step for that row step: the same for square cells, else the room, or the width asked for within it. */
  const fitPitchX = (pitchY: number) => (!wide ? pitchY : fixedWidth !== null ? Math.min(fixedWidth, fillAcross) : fillAcross);

  let top = PAD + NOTE_SIZE + LABEL_GAP;
  let pitchY = fitPitchY(top);
  let pitchX = fitPitchX(pitchY);
  const rotated = colWidest > pitchX - 4;
  let colRoom = colWidest;
  if (rotated) {
    // Turned names need height: up to a third of the chart's, cut to fit it.
    colRoom = Math.min(colWidest, (height * 0.33) / SIN_TURN);
    top = PAD + colRoom * SIN_TURN + NOTE_SIZE;
    pitchY = fitPitchY(top);
    pitchX = fitPitchX(pitchY);
  }
  if (!(pitchX > 0) || !(pitchY > 0)) return layout;
  const gap = Math.min(pitchX, pitchY) >= WIDE_PITCH ? PART_GAP : 1;
  const drawnWidth = pitchX - (pitchX >= 8 ? gap : 0);
  const drawnHeight = pitchY - (pitchY >= 8 ? gap : 0);
  const gridX = left + Math.max(0, (across - columns.length * pitchX) / 2);
  // Turned names lean left over the row names: no further than the chart's edge.
  if (rotated) colRoom = Math.max(0, Math.min(colRoom, (gridX + drawnWidth / 2 - 2 - (NOTE_SIZE * SIN_TURN) / 2) / SIN_TURN));
  layout.grid = { x: gridX, y: top, width: columns.length * pitchX, height: rows.length * pitchY };
  layout.pitchX = pitchX;
  layout.pitchY = pitchY;
  layout.pitch = Math.min(pitchX, pitchY);

  const format = options.valueFormat ?? twoDecimals;
  const showValues = options.showValues !== false;
  const valueSize = Math.max(SMALLEST_VALUE, Math.min(LABEL_SIZE, pitchY / 3));
  // Each name with itself is 1 by definition: it is written, and says nothing by its colour.
  layout.itself = square && rows.every((_, i) => Math.abs((options.values[i]?.[i] ?? NaN) - 1) < 1e-9);
  const quiet = groundInk(theme, ITSELF_INK, theme.grid);
  for (let r = 0; r < rows.length; r++) {
    layout.at.push([]);
    for (let c = 0; c < columns.length; c++) {
      const value = options.values[r]?.[c];
      if (!Number.isFinite(value) || !keeps(options.triangle, square, r, c)) continue;
      const own = layout.itself && r === c;
      const color = own ? quiet : scaleColor(value, scale);
      const text = showValues ? format(value) : '';
      const fits = showValues && pitchY >= 18 && measure(text, valueSize) <= pitchX - 4;
      const placed: MatrixCellRect = {
        x: gridX + c * pitchX,
        y: top + r * pitchY,
        width: drawnWidth,
        height: drawnHeight,
        size: Math.min(drawnWidth, drawnHeight),
        cell: { row: rows[r], column: columns[c], value, rowIndex: r, columnIndex: c },
        color,
        text: fits ? text : null,
        textColor: own ? theme.textSecondary : readableText(color),
      };
      layout.cells.push(placed);
      layout.at[r][c] = placed;
    }
  }

  // Names a line apart at least; turned ones sit closer across their slant.
  const rowEvery = Math.max(1, Math.ceil(NOTE_SIZE / pitchY));
  const colEvery = Math.max(1, Math.ceil(NOTE_SIZE / (rotated ? pitchX * SIN_TURN : pitchX)));
  for (let r = 0; r < rows.length; r += rowEvery) {
    layout.rowLabels.push({ text: fitText(rows[r], rowRoom, measure, NOTE_SIZE), index: r, x: gridX - LABEL_GAP, y: top + r * pitchY + drawnHeight / 2 });
  }
  for (let c = 0; c < columns.length; c += colEvery) {
    layout.columnLabels.push({ text: fitText(columns[c], colRoom, measure, NOTE_SIZE), index: c, x: gridX + c * pitchX + drawnWidth / 2, y: top - LABEL_GAP, rotated });
  }
  if (legendRoom > 0) {
    // As wide as the matrix, or as its labels need where the matrix is narrower (a column or two).
    const labels = colorBarLabelWidth(scale, format, (t) => measure(t, BAR_LABEL_SIZE));
    layout.bar = { x: gridX, y: top + rows.length * pitchY + 8, width: Math.min(Math.max(layout.grid.width, labels), width - gridX - PAD), height: legendRoom - 8 };
  }
  return layout;
}

/** The cell under the pointer, if one is drawn there. */
export function hitMatrixCell(layout: MatrixLayout, x: number, y: number): MatrixCellRect | null {
  const { grid, pitchX, pitchY } = layout;
  if (pitchX <= 0 || pitchY <= 0 || x < grid.x || y < grid.y || x >= grid.x + grid.width || y >= grid.y + grid.height) return null;
  return layout.at[Math.floor((y - grid.y) / pitchY)]?.[Math.floor((x - grid.x) / pitchX)] ?? null;
}

/** Whether there is no value to show: not the same as no room for the cells. */
function hasNoValue(layout: MatrixLayout, options: MatrixChartOptions): boolean {
  if (layout.cells.length > 0) return false;
  // The rows may be missing, or be no rows, where the options come from plain JavaScript.
  const { values } = options as { values?: unknown };
  return !(Array.isArray(values) && values.some((row) => Array.isArray(row) && row.some((value) => Number.isFinite(value))));
}

export function renderMatrix(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: MatrixChartOptions,
  theme: Theme,
  pointer: { x: number; y: number } | null,
  layout: MatrixLayout = computeMatrixLayout(options, width, height, theme, canvasMeasure(ctx, theme)),
): MatrixLayout {
  const format = options.valueFormat ?? twoDecimals;
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);
  if (hasNoValue(layout, options) && drawEmptyText(ctx, width, height, options, theme)) return layout;
  const hovered = pointer && options.crosshair !== false ? hitMatrixCell(layout, pointer.x, pointer.y) : null;

  ctx.save();
  const valueSize = Math.max(SMALLEST_VALUE, Math.min(LABEL_SIZE, layout.pitchY / 3));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontOf(theme, valueSize);
  for (const c of layout.cells) {
    ctx.fillStyle = c.color;
    fillBar(ctx, c, 'all', CORNER);
    if (c.text) {
      ctx.fillStyle = c.textColor;
      ctx.fillText(c.text, c.x + c.width / 2, c.y + c.height / 2);
    }
  }
  if (hovered) {
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(hovered.x + 0.75, hovered.y + 0.75, hovered.width - 1.5, hovered.height - 1.5);
  }

  ctx.font = fontOf(theme, NOTE_SIZE);
  ctx.fillStyle = theme.textSecondary;
  ctx.textAlign = 'right';
  for (const l of layout.rowLabels) {
    ctx.fillStyle = hovered && hovered.cell.rowIndex === l.index ? theme.text : theme.textSecondary;
    ctx.fillText(l.text, l.x, l.y);
  }
  for (const l of layout.columnLabels) {
    ctx.fillStyle = hovered && hovered.cell.columnIndex === l.index ? theme.text : theme.textSecondary;
    if (l.rotated) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(TURN);
      ctx.textAlign = 'right';
      ctx.fillText(l.text, 0, 0);
      ctx.restore();
    } else {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(l.text, l.x, l.y);
      ctx.textBaseline = 'middle';
    }
  }
  ctx.restore();

  if (layout.bar) drawColorBar(ctx, layout.bar, layout.scale, format, theme);

  if (hovered && pointer) {
    const { cell } = hovered;
    const own = layout.itself && cell.rowIndex === cell.columnIndex;
    drawTooltip(ctx, [
      { text: `${cell.row} × ${cell.column}`, bold: true, ...(own ? {} : { color: hovered.color }) },
      { text: format(cell.value) },
    ], pointer, { x: 0, y: 0, width, height }, theme);
  }
  return layout;
}

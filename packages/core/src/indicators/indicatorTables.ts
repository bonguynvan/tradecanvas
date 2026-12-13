import type { IndicatorDrawing, IndicatorTableCell, IndicatorTableDrawing, Rect, ViewportState } from '@tradecanvas/commons';
import { crispBox, crispX, crispY } from '../charts/pixelGrid.js';
import { drawOf, faded, inkFor, linesOf, wordsHeight, wordsSize, writeWords, type Draw, type ShapeStyle, type Words } from './indicatorDraw.js';

/** Room between a table and its pane's edges, and between it and what it keeps clear of. */
const MARGIN = 6;
/** Room around a cell's text, across and up and down. */
const PAD_X = 6;
const PAD_Y = 4;
/** The least a table is made smaller to fit its pane: past it, it runs off. */
const LEAST_SCALE = 0.5;
/** The sizes tried where there is less room than the pane. */
const SCALES = [0.85, 0.7, 0.6, LEAST_SCALE];
/** The most columns and rows a table has, and cells it draws. */
const MOST_TRACKS = 100;
const MOST_CELLS = 2000;
/** The largest a cell's text is, px. */
const MOST_SIZE = 200;

interface Cell {
  cell: IndicatorTableCell;
  column: number;
  row: number;
  /** The columns and rows it takes, those of the table alone. */
  columns: number;
  rows: number;
  lines: string[];
  size: number;
  width: number;
  height: number;
}

const track = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.min(MOST_TRACKS, Math.max(0, Math.floor(n))) : 0);
const part = (percent: number | undefined, of: number): number => (typeof percent === 'number' && percent > 0 ? (Math.min(100, percent) / 100) * of : 0);

/** A table's cells as they are drawn, each place's last, with the room their text takes; those under a span left out. */
function cellsOf(table: IndicatorTableDrawing, d: Draw): Cell[] {
  const columns = track(table.columns);
  const rows = track(table.rows);
  const places = new Map<number, Cell>();
  for (const cell of Array.isArray(table.cells) ? (table.cells as readonly IndicatorTableCell[]).slice(0, MOST_CELLS) : []) {
    if (!cell || !(cell.column >= 0 && cell.column < columns) || !(cell.row >= 0 && cell.row < rows)) continue;
    if (cell.text !== undefined && typeof cell.text !== 'string') continue;
    const column = Math.floor(cell.column);
    const row = Math.floor(cell.row);
    const size = cell.size !== undefined && cell.size > 0 ? Math.min(MOST_SIZE, cell.size) : d.fontSize;
    const lines = cell.text ? linesOf(cell.text) : [];
    const words = lines.length > 0 ? wordsSize(d, lines, size, cell) : { width: 0, height: 0 };
    const { width, height } = d.viewport.chartRect;
    places.set(row * columns + column, {
      cell, column, row, lines, size,
      columns: Math.min(columns - column, Math.max(1, track(cell.columnSpan))),
      rows: Math.min(rows - row, Math.max(1, track(cell.rowSpan))),
      width: Math.max(words.width > 0 ? words.width + PAD_X * 2 : 0, part(cell.width, width)),
      height: Math.max(words.height > 0 ? words.height + PAD_Y * 2 : 0, part(cell.height, height)),
    });
  }
  const cells = [...places.values()];
  const covered = new Set<number>();
  for (const { column, row, columns: across, rows: down } of cells) {
    for (let r = row; r < row + down; r++) for (let c = column; c < column + across; c++) if (r !== row || c !== column) covered.add(r * columns + c);
  }
  return cells.filter(({ column, row }) => !covered.has(row * columns + column));
}

/** How wide each column is, or how high each row: as its largest cell, and the last of a span's as the span needs. */
function tracksOf(cells: readonly Cell[], count: number, read: (cell: Cell) => { at: number; span: number; size: number }): number[] {
  const sizes = new Array<number>(count).fill(0);
  const all = cells.map(read);
  for (const { at, span, size } of all) if (span === 1) sizes[at] = Math.max(sizes[at], size);
  for (const { at, span, size } of all) {
    if (span === 1) continue;
    const had = sizes.slice(at, at + span).reduce((sum, s) => sum + s, 0);
    if (size > had) sizes[at + span - 1] += size - had;
  }
  return sizes;
}

const sum = (sizes: readonly number[], from = 0, count = sizes.length): number => sizes.slice(from, from + count).reduce((total, s) => total + s, 0);

interface Layout {
  cells: Cell[];
  widths: number[];
  heights: number[];
  width: number;
  height: number;
}

/** The tracks of a table, in whole px: its cells' edges are on them. */
function layOut(table: IndicatorTableDrawing, measured: readonly Cell[], scale: number): Layout {
  const cells = measured.map((c) => ({ ...c, size: c.size * scale, width: Math.ceil(c.width * scale), height: Math.ceil(c.height * scale) }));
  const widths = tracksOf(cells, track(table.columns), (c) => ({ at: c.column, span: c.columns, size: c.width }));
  const heights = tracksOf(cells, track(table.rows), (c) => ({ at: c.row, span: c.rows, size: c.height }));
  return { cells, widths, heights, width: sum(widths), height: sum(heights) };
}

const crosses = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Where a table goes when the pane is clear: in its place, its head and its left side on the pane when it is larger. */
function seatOf(table: IndicatorTableDrawing, { width, height }: Layout, pane: Rect): Rect {
  const [vertical, horizontal] = table.position.split('-');
  const x = horizontal === 'left' ? pane.x + MARGIN : horizontal === 'right' ? pane.x + pane.width - MARGIN - width : pane.x + (pane.width - width) / 2;
  const y = vertical === 'top' ? pane.y + MARGIN : vertical === 'bottom' ? pane.y + pane.height - MARGIN - height : pane.y + (pane.height - height) / 2;
  return { x: Math.round(Math.max(pane.x + MARGIN, x)), y: Math.round(Math.max(pane.y + MARGIN, y)), width, height };
}

/**
 * The place nearest a table's own that is clear of what is there: down from
 * the top, up from the foot, either way from the middle; null when the pane
 * has no such room.
 */
function clearPlace(table: IndicatorTableDrawing, layout: Layout, pane: Rect, taken: readonly Rect[]): Rect | null {
  const seat = seatOf(table, layout, pane);
  const beside = taken.filter((box) => box.x < seat.x + seat.width && seat.x < box.x + box.width);
  const under = beside.map((box) => Math.round(box.y + box.height + MARGIN));
  const over = beside.map((box) => Math.round(box.y - MARGIN - seat.height));
  const [vertical] = table.position.split('-');
  const rows = vertical === 'top' ? under.filter((y) => y > seat.y) : vertical === 'bottom' ? over.filter((y) => y < seat.y) : [...under, ...over];
  const fits = (box: Rect) => box.y >= pane.y && box.y + box.height <= pane.y + pane.height && !beside.some((other) => crosses(box, other));
  const places = [seat.y, ...rows].sort((a, b) => Math.abs(a - seat.y) - Math.abs(b - seat.y)).map((y) => ({ ...seat, y }));
  return places.find(fits) ?? null;
}

function paint(d: Draw, box: Rect, color: string): void {
  const at = crispBox(d.ctx, box.x, box.y, box.width, box.height);
  d.ctx.beginPath();
  d.ctx.rect(at.x, at.y, at.w, at.h);
  d.ctx.fillStyle = color;
  d.ctx.fill();
}

/** The outlines of boxes, in one: where two meet there is one line, on whole pixels of the screen. */
function outline(d: Draw, boxes: readonly Rect[], color: string, width: number): void {
  const { ctx } = d;
  // The middle of a line of an odd width is between two pixels.
  const half = Math.round(width) % 2 === 1 ? 0.5 : 0;
  ctx.beginPath();
  for (const box of boxes) {
    const left = crispX(ctx, box.x + half, width).x;
    const top = crispY(ctx, box.y + half, width).y;
    ctx.rect(left, top, crispX(ctx, box.x + box.width + half, width).x - left, crispY(ctx, box.y + box.height + half, width).y - top);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = crispX(ctx, 0, width).width;
  ctx.stroke();
}

function drawCell({ cell, lines, size }: Cell, box: Rect, d: Draw, background: string | undefined, scale: number): void {
  if (cell.color) paint(d, box, cell.color);
  if (lines.length === 0) return;
  const own = inkFor([background, cell.color], d);
  const ink = cell.textColor === undefined ? own : { ...own, ink: cell.textColor };
  const align = cell.align ?? 'center';
  const x = align === 'left' ? box.x + PAD_X * scale : align === 'right' ? box.x + box.width - PAD_X * scale : box.x + box.width / 2;
  const half = wordsHeight(lines, size) / 2 + PAD_Y * scale;
  const y = cell.verticalAlign === 'top' ? box.y + half : cell.verticalAlign === 'bottom' ? box.y + box.height - half : box.y + box.height / 2;
  writeWords(d, lines, x, y, size, align, ink, cell);
}

/** A table; the box it took, null with nothing in it. */
function drawTable(table: IndicatorTableDrawing, d: Draw, taken: readonly Rect[]): Rect | null {
  const pane = d.viewport.chartRect;
  // Measured once: words made smaller take as much less room.
  const cells = cellsOf(table, d);
  const whole = layOut(table, cells, 1);
  if (whole.width <= 0 || whole.height <= 0) return null;
  const fit = Math.min(1, (pane.width - MARGIN * 2) / whole.width, (pane.height - MARGIN * 2) / whole.height);
  const largest = Math.max(LEAST_SCALE, fit);
  // As large as the room that is clear lets it be, or over what is there when no size of it is.
  const tries = [largest, ...SCALES.filter((s) => s < largest)].map((scale) => ({ scale, layout: layOut(table, cells, scale) }));
  const clear = tries.reduce<{ scale: number; layout: Layout; box: Rect } | null>((found, one) => {
    const box = found ? null : clearPlace(table, one.layout, pane, taken);
    return box ? { ...one, box } : found;
  }, null);
  const { scale, layout, box } = clear ?? { ...tries[0], box: seatOf(table, tries[0].layout, pane) };
  if (table.background) paint(d, box, table.background);
  const boxes = layout.cells.map((cell) => ({
    cell,
    box: {
      x: box.x + sum(layout.widths, 0, cell.column),
      y: box.y + sum(layout.heights, 0, cell.row),
      width: sum(layout.widths, cell.column, cell.columns),
      height: sum(layout.heights, cell.row, cell.rows),
    },
  }));
  for (const { cell, box: at } of boxes) drawCell(cell, at, d, table.background, scale);
  if (table.borderColor && (table.borderWidth ?? 1) > 0) outline(d, boxes.map(({ box: at }) => at), table.borderColor, table.borderWidth ?? 1);
  if (table.frameColor && (table.frameWidth ?? 1) > 0) outline(d, [box], table.frameColor, table.frameWidth ?? 1);
  return box;
}

const POSITION = /^(?:top|middle|bottom)-(?:left|center|right)$/;

/** Whether an indicator draws a table. */
export const hasTables = (drawings: readonly IndicatorDrawing[] | undefined): boolean => drawings?.some((drawing) => drawing.kind === 'table') ?? false;

/**
 * An indicator's tables, the last of each place, clear of the boxes taken in
 * the pane's corners; the boxes taken with them.
 */
export function renderIndicatorTables(
  ctx: CanvasRenderingContext2D,
  drawings: readonly IndicatorDrawing[],
  viewport: ViewportState,
  style: ShapeStyle,
  words: Words,
  taken: readonly Rect[] = [],
): readonly Rect[] {
  const places = new Map<string, IndicatorTableDrawing>();
  for (const drawing of drawings) if (drawing.kind === 'table' && POSITION.test(drawing.position)) places.set(drawing.position, drawing);
  if (places.size === 0) return taken;
  const d = drawOf(ctx, viewport, style, words);
  const boxes = [...taken];
  faded(ctx, style, () => {
    for (const table of places.values()) {
      const box = drawTable(table, d, boxes);
      if (box) boxes.push(box);
    }
  });
  return boxes;
}

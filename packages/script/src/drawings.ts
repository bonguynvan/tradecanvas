import type {
  IndicatorBoxDrawing,
  IndicatorDrawing,
  IndicatorLabelDrawing,
  IndicatorLineDrawing,
  IndicatorLineFillDrawing,
  IndicatorPoint,
  IndicatorPolylineDrawing,
  IndicatorTableCell,
  IndicatorTableDrawing,
} from '@tradecanvas/commons';
import type { Scope } from './scope.js';

export type LabelProps = Omit<IndicatorLabelDrawing, 'kind'>;
export type LineProps = Omit<IndicatorLineDrawing, 'kind'>;
export type BoxProps = Omit<IndicatorBoxDrawing, 'kind'>;
export type PolylineProps = Omit<IndicatorPolylineDrawing, 'kind'>;
export type LineFillProps = Pick<IndicatorLineFillDrawing, 'color'>;
export type TableProps = Omit<IndicatorTableDrawing, 'kind' | 'cells'>;
export type TableCellProps = Omit<IndicatorTableCell, 'column' | 'row'>;

/** A shape a script drew: changed or taken away on a later bar. */
export interface DrawingHandle<P> {
  /** Change some of it; a shape taken away (by the script, or as the oldest past the limit) is left as it is. */
  set(changes: Partial<P>): void;
  /** Take it away. */
  remove(): void;
}

/** A table a script drew, filled a cell at a time. */
export interface TableHandle extends DrawingHandle<Omit<TableProps, 'columns' | 'rows'>> {
  /** Set a cell, its column and row from 0; set again, it keeps what is not said. */
  cell(column: number, row: number, props: TableCellProps): void;
  /** Empty the cells from one to another, both with them; with no second, that one; with none, all. */
  clear(column?: number, row?: number, toColumn?: number, toRow?: number): void;
}

/** The most of each kind a script keeps; past it, the oldest goes. */
export interface DrawingLimits {
  /** Labels kept: default 50, at most 500. */
  maxLabels?: number;
  /** Lines kept: default 50, at most 500. */
  maxLines?: number;
  /** Boxes kept: default 50, at most 500. */
  maxBoxes?: number;
  /** Lines through many points kept: default 50, at most 100. */
  maxPolylines?: number;
}

/** A table as kept: its cells by their place, of which the list makes the drawing's. */
interface KeptTable extends Omit<IndicatorTableDrawing, 'cells'> {
  readonly cells: Map<number, IndicatorTableCell>;
}

/** The space between two lines as kept: the lines by id, as they are when listed. */
interface KeptFill extends LineFillProps {
  kind: 'lineFill';
  readonly between: readonly [number, number];
}

type Kept = Exclude<IndicatorDrawing, IndicatorTableDrawing | IndicatorLineFillDrawing> | KeptTable | KeptFill;
type Kind = Kept['kind'];

/** The most a script keeps of a kind unless it says otherwise, and the most it may ask for. */
const DEFAULT_MAX = 50;
const MOST = 500;
const MOST_POLYLINES = 100;
/** The most points a line goes through, the most columns and rows a table has, and the most of them filled. */
const MOST_POINTS = 10_000;
const MOST_TRACKS = 100;
const MOST_CELLS = 2000;

/** A limit as asked, within 1 and the most; none asked (or not a number): the default. */
const limitOf = (asked: number | undefined, most = MOST) =>
  asked === undefined || Number.isNaN(asked) ? DEFAULT_MAX : Math.min(most, Math.max(1, Math.floor(asked)));

/** Whether a point is a bar and a value: a script in plain JS may give anything. */
const isPoint = (p: unknown): p is IndicatorPoint =>
  !!p && typeof (p as IndicatorPoint).bar === 'number' && typeof (p as IndicatorPoint).value === 'number';

/** The points a kind needs, by the field each is under. */
const POINTS: Record<Kind, readonly ('at' | 'from' | 'to')[]> = { label: ['at'], line: ['from', 'to'], box: ['from', 'to'], polyline: [], lineFill: [], table: [] };

const POSITION = /^(?:top|middle|bottom)-(?:left|center|right)$/;
const isTracks = (n: unknown): boolean => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MOST_TRACKS;

/** Throws, for the script's error, when a shape lacks what it needs. */
function checked<D extends Kept>(drawing: D): D {
  for (const key of POINTS[drawing.kind]) {
    if (!isPoint((drawing as unknown as Record<string, unknown>)[key])) throw new Error(`a ${drawing.kind} needs ${key}: { bar, value }`);
  }
  if (drawing.kind === 'polyline') {
    if (!Array.isArray(drawing.points) || !drawing.points.every(isPoint)) throw new Error('a polyline needs points: [{ bar, value }]');
    if (drawing.points.length > MOST_POINTS) throw new Error(`a polyline goes through at most ${MOST_POINTS} points`);
  }
  if (drawing.kind === 'lineFill' && typeof drawing.color !== 'string') throw new Error('the space between two lines needs a color');
  if (drawing.kind === 'table') {
    if (!POSITION.test(drawing.position)) throw new Error("a table needs a position: 'top-right'");
    if (!isTracks(drawing.columns) || !isTracks(drawing.rows)) throw new Error(`a table has 1 to ${MOST_TRACKS} columns and rows`);
  }
  return drawing;
}

/** A copy of a point, so the script changing its own object later changes nothing drawn. */
const pointOf = (p: IndicatorPoint): IndicatorPoint => ({ bar: p.bar, value: p.value });

/** A drawing with its points its own. */
function copied<D extends Kept>(drawing: D): D {
  const out: Record<string, unknown> = { ...drawing };
  for (const key of ['at', 'from', 'to'] as const) {
    const point = out[key] as IndicatorPoint | undefined;
    if (point) out[key] = pointOf(point);
  }
  if (drawing.kind === 'polyline') out.points = drawing.points.map(pointOf);
  return out as unknown as D;
}

/**
 * The labels, lines, boxes and tables a script draws, kept from bar to bar.
 * On the live bar it records how to undo each change, so a tick that runs
 * the bar again starts from the shapes as the bar before left them.
 */
export class ScriptDrawings {
  /** By id: an id is the order made in. */
  private readonly items = new Map<number, Kept>();
  private readonly order: Record<Kind, number[]> = { label: [], line: [], box: [], polyline: [], lineFill: [], table: [] };
  private readonly limits: Record<Kind, number>;
  /** The id of the shape a handle is of. */
  private readonly ids = new WeakMap<object, number>();
  /** The handle of each shape kept, by its id: what `all` lists. */
  private readonly handles = new Map<number, object>();
  private nextId = 0;
  private undo: (() => void)[] = [];

  constructor(private readonly scope: Scope, limits: DrawingLimits = {}) {
    this.limits = {
      label: limitOf(limits.maxLabels),
      line: limitOf(limits.maxLines),
      box: limitOf(limits.maxBoxes),
      polyline: limitOf(limits.maxPolylines, MOST_POLYLINES),
      lineFill: MOST,
      table: DEFAULT_MAX,
    };
    scope.units.push({
      commit: () => {
        this.undo = [];
      },
      rollback: () => {
        for (let i = this.undo.length - 1; i >= 0; i--) this.undo[i]();
        this.undo = [];
      },
    });
  }

  label(props: LabelProps): DrawingHandle<LabelProps> {
    return this.add({ kind: 'label', ...props });
  }

  line(props: LineProps): DrawingHandle<LineProps> {
    return this.add({ kind: 'line', ...props });
  }

  box(props: BoxProps): DrawingHandle<BoxProps> {
    return this.add({ kind: 'box', ...props });
  }

  /** A line through many points, in their order. */
  polyline(props: PolylineProps): DrawingHandle<PolylineProps> {
    return this.add({ kind: 'polyline', ...props });
  }

  /**
   * The space between two lines, filled: it follows them, goes with either,
   * and takes the place of one between the same two.
   */
  fill(a: DrawingHandle<LineProps>, b: DrawingHandle<LineProps>, props: LineFillProps): DrawingHandle<LineFillProps> {
    const between = [a, b].map((handle) => (handle && typeof handle === 'object' ? this.ids.get(handle) : undefined));
    const isLine = (id: number | undefined): id is number => id !== undefined && (this.items.get(id)?.kind ?? 'line') === 'line';
    const [first, second] = between;
    if (!isLine(first) || !isLine(second)) throw new Error('fill takes two lines of the same drawings');
    const same = this.order.lineFill.find((id) => {
      const had = (this.items.get(id) as KeptFill).between;
      return had.includes(first) && had.includes(second);
    });
    if (same !== undefined) this.remove(same);
    const handle = this.add<KeptFill>({ kind: 'lineFill', color: props?.color, between: [first, second] });
    // Between lines already taken away there is nothing.
    if (!this.items.has(first) || !this.items.has(second)) handle.remove();
    return handle;
  }

  /** A table in a place of the pane, filled a cell at a time (`cell`). Of those in one place, the last made is shown. */
  table(props: TableProps): TableHandle {
    const handle = this.add<KeptTable>({ kind: 'table', ...props, cells: new Map() });
    const id = this.ids.get(handle) as number;
    const table: TableHandle = {
      set: ({ position, background, frameColor, frameWidth, borderColor, borderWidth }) => {
        const said = Object.entries({ position, background, frameColor, frameWidth, borderColor, borderWidth }).filter(([, v]) => v !== undefined);
        this.change(id, Object.fromEntries(said));
      },
      remove: () => this.remove(id),
      cell: (column, row, cell) => this.setCell(id, column, row, cell),
      clear: (column, row, toColumn = column, toRow = row) => this.clearCells(id, column, row, toColumn, toRow),
    };
    this.handles.set(id, table);
    return table;
  }

  /**
   * The handles of the shapes of a kind still kept, oldest first: those the
   * script has not taken away, and the limit has not let go (Pine's
   * `label.all`). A tick's shapes are those of its own run only.
   */
  all(kind: 'table'): TableHandle[];
  all(kind: 'label'): DrawingHandle<LabelProps>[];
  all(kind: 'line'): DrawingHandle<LineProps>[];
  all(kind: 'box'): DrawingHandle<BoxProps>[];
  all(kind: 'polyline'): DrawingHandle<PolylineProps>[];
  all(kind: 'lineFill'): DrawingHandle<LineFillProps>[];
  all(kind: Kind): object[] {
    if (!Object.hasOwn(this.order, kind)) throw new Error(`no shape is a ${String(kind)}`);
    return this.order[kind].map((id) => this.handles.get(id) as object);
  }

  /** The shapes kept, in the order made. */
  list(): IndicatorDrawing[] {
    return [...this.items.keys()].sort((a, b) => a - b).map((id) => this.drawingOf(this.items.get(id)!));
  }

  private drawingOf(item: Kept): IndicatorDrawing {
    if (item.kind === 'table') return { ...item, cells: [...item.cells.values()] };
    if (item.kind !== 'lineFill') return item;
    const [a, b] = item.between;
    return { kind: 'lineFill', color: item.color, lines: [this.items.get(a) as IndicatorLineDrawing, this.items.get(b) as IndicatorLineDrawing] };
  }

  private record(step: () => void): void {
    if (this.scope.live) this.undo.push(step);
  }

  private add<D extends Kept>(drawing: D): DrawingHandle<Omit<D, 'kind'>> {
    checked(drawing);
    const id = this.nextId++;
    this.record(() => {
      this.nextId = id;
    });
    this.items.set(id, copied(drawing));
    this.record(() => {
      this.items.delete(id);
    });
    const ids = this.order[drawing.kind];
    ids.push(id);
    this.record(() => {
      ids.pop();
    });
    while (ids.length > this.limits[drawing.kind]) this.remove(ids[0]);
    const handle = {
      set: (changes: Partial<Omit<D, 'kind'>>) => this.change(id, changes as Partial<Kept>),
      remove: () => this.remove(id),
    };
    this.ids.set(handle, id);
    this.handles.set(id, handle);
    this.record(() => {
      this.handles.delete(id);
    });
    return handle;
  }

  private change(id: number, changes: Partial<Kept>): void {
    const before = this.items.get(id);
    if (!before) return;
    this.items.set(id, copied(checked({ ...before, ...changes, kind: before.kind } as Kept)));
    this.record(() => {
      this.items.set(id, before);
    });
  }

  private remove(id: number): void {
    const before = this.items.get(id);
    if (!before) return;
    this.items.delete(id);
    const ids = this.order[before.kind];
    const at = ids.indexOf(id);
    if (at >= 0) ids.splice(at, 1);
    const handle = this.handles.get(id);
    this.handles.delete(id);
    this.record(() => {
      this.items.set(id, before);
      if (at >= 0) ids.splice(at, 0, id);
      if (handle) this.handles.set(id, handle);
    });
    if (before.kind !== 'line') return;
    for (const fill of [...this.order.lineFill]) if ((this.items.get(fill) as KeptFill).between.includes(id)) this.remove(fill);
  }

  private setCell(id: number, column: number, row: number, props: TableCellProps): void {
    const table = this.items.get(id);
    if (table?.kind !== 'table') return;
    const { columns, rows, cells } = table;
    if (!(column >= 0 && column < columns && row >= 0 && row < rows)) {
      throw new Error(`a table of ${columns} columns and ${rows} rows has no column ${column}, row ${row}`);
    }
    const place = Math.floor(row) * columns + Math.floor(column);
    const before = cells.get(place);
    if (!before && cells.size >= MOST_CELLS) throw new Error(`a table has at most ${MOST_CELLS} cells filled`);
    cells.set(place, { ...before, ...props, column: Math.floor(column), row: Math.floor(row) });
    this.record(() => {
      if (before) cells.set(place, before);
      else cells.delete(place);
    });
  }

  private clearCells(id: number, column = 0, row = 0, toColumn = Infinity, toRow = Infinity): void {
    const table = this.items.get(id);
    if (table?.kind !== 'table') return;
    const { cells } = table;
    const isCleared = (cell: IndicatorTableCell) => cell.column >= column && cell.column <= toColumn && cell.row >= row && cell.row <= toRow;
    const cleared = [...cells].filter(([, cell]) => isCleared(cell));
    if (cleared.length === 0) return;
    // As it was, in the order it was filled in: what is put back is the whole.
    const before = this.scope.live ? [...cells] : null;
    for (const [place] of cleared) cells.delete(place);
    if (!before) return;
    this.record(() => {
      cells.clear();
      for (const [place, cell] of before) cells.set(place, cell);
    });
  }
}

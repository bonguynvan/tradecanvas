import type { IndicatorLevelLook, Theme } from '@tradecanvas/commons';
import { lineDash } from '@tradecanvas/commons';

/** A level with no look of its own: the axis colour, faint, dashed. */
const PLAIN_ALPHA = 0.45;
const LEVEL_DASH = [4, 4];
/** How wide a level is drawn with no width of its own, and the widths one is kept within, px. */
const LEVEL_WIDTH = 1;
const LEVEL_WIDTH_RANGE = [1, 10] as const;

/** The levels drawn in one look: one stroke for all of them. */
export interface LevelStroke {
  color: string;
  alpha: number;
  dash: number[];
  /** How wide the stroke is, px. */
  width: number;
  prices: number[];
}

/** A look's width kept within reason; one that is no width is the plain one. */
function levelWidth(width: number | undefined): number {
  if (width === undefined || !Number.isFinite(width)) return LEVEL_WIDTH;
  return Math.min(LEVEL_WIDTH_RANGE[1], Math.max(LEVEL_WIDTH_RANGE[0], width));
}

/**
 * A pane's levels grouped by how they are drawn: those an indicator gave a
 * look (`levelLooks`, by price) in its colour, dash and width, whole (a dash
 * or a width with no colour stays faint in the axis colour); the others faint and dashed in
 * the axis colour, as levels always were. A level the viewer moved off its
 * price is plain.
 */
export function levelStrokes(levels: readonly number[], looks: readonly IndicatorLevelLook[] | undefined, theme: Pick<Theme, 'axisLabel'>): LevelStroke[] {
  const plain: LevelStroke = { color: theme.axisLabel, alpha: PLAIN_ALPHA, dash: [...LEVEL_DASH], width: LEVEL_WIDTH, prices: [] };
  const styled = new Map<string, LevelStroke>();
  for (const price of levels) {
    const look = looks?.find((l) => l.price === price);
    if (!look || (look.color === undefined && look.lineStyle === undefined && look.width === undefined)) {
      plain.prices.push(price);
      continue;
    }
    // A dash with no colour keeps the plain level's colour and faintness.
    const color = look.color ?? theme.axisLabel;
    const alpha = look.color === undefined ? PLAIN_ALPHA : 1;
    const dash = lineDash(look.lineStyle ?? 'dashed', LEVEL_DASH);
    const width = levelWidth(look.width);
    const id = `${color}|${alpha}|${dash.join(',')}|${width}`;
    let stroke = styled.get(id);
    if (!stroke) {
      stroke = { color, alpha, dash, width, prices: [] };
      styled.set(id, stroke);
    }
    stroke.prices.push(price);
  }
  return [...(plain.prices.length > 0 ? [plain] : []), ...styled.values()];
}

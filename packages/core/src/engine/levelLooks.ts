import type { IndicatorLevelLook, Theme } from '@tradecanvas/commons';
import { lineDash } from '@tradecanvas/commons';

/** A level with no look of its own: the axis colour, faint, dashed. */
const PLAIN_ALPHA = 0.45;
const LEVEL_DASH = [4, 4];

/** The levels drawn in one look: one stroke for all of them. */
export interface LevelStroke {
  color: string;
  alpha: number;
  dash: number[];
  prices: number[];
}

/**
 * A pane's levels grouped by how they are drawn: those an indicator gave a
 * look (`levelLooks`, by price) in its colour and dash, whole (a dash with
 * no colour stays faint in the axis colour); the others faint and dashed in
 * the axis colour, as levels always were. A level the viewer moved off its
 * price is plain.
 */
export function levelStrokes(levels: readonly number[], looks: readonly IndicatorLevelLook[] | undefined, theme: Pick<Theme, 'axisLabel'>): LevelStroke[] {
  const plain: LevelStroke = { color: theme.axisLabel, alpha: PLAIN_ALPHA, dash: [...LEVEL_DASH], prices: [] };
  const styled = new Map<string, LevelStroke>();
  for (const price of levels) {
    const look = looks?.find((l) => l.price === price);
    if (!look || (look.color === undefined && look.lineStyle === undefined)) {
      plain.prices.push(price);
      continue;
    }
    // A dash with no colour keeps the plain level's colour and faintness.
    const color = look.color ?? theme.axisLabel;
    const alpha = look.color === undefined ? PLAIN_ALPHA : 1;
    const dash = lineDash(look.lineStyle ?? 'dashed', LEVEL_DASH);
    const id = `${color}|${alpha}|${dash.join(',')}`;
    let stroke = styled.get(id);
    if (!stroke) {
      stroke = { color, alpha, dash, prices: [] };
      styled.set(id, stroke);
    }
    stroke.prices.push(price);
  }
  return [...(plain.prices.length > 0 ? [plain] : []), ...styled.values()];
}

import { contrastRatio, readableOn } from '@tradecanvas/commons';

const WHITE = '#ffffff';
const DARK = '#0b0d10';
/** The contrast a tag's words have on it, at the least (WCAG, small text). */
const TEXT_CONTRAST = 4.5;
/**
 * The least contrast white has on a colour that is deepened to carry it. Under
 * it the colour is a light one (an amber, a yellow): deep enough for white it
 * would be another colour, so it stays and takes the dark ink.
 */
const DEEPENED_FROM = 2.4;

/** What a coloured tag is filled with, and the ink on it. */
export interface TagColors {
  fill: string;
  ink: string;
}

/**
 * The fill and the ink of a tag in `color`: white on a full colour, a shade
 * deeper where white would not read on it, and dark on a light colour. Dark
 * ink on a middle blue, red or green reads by its ratio and looks muddy.
 * `deepenedFrom`: the contrast with white under which a colour counts as light.
 */
export function tagColors(color: string, deepenedFrom = DEEPENED_FROM): TagColors {
  const ratio = contrastRatio(color, WHITE);
  if (ratio === null) return { fill: color, ink: WHITE };
  if (ratio < deepenedFrom) return { fill: color, ink: DARK };
  return { fill: readableOn(color, WHITE, '#000000', TEXT_CONTRAST), ink: WHITE };
}

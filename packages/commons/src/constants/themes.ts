import type { PriceLimitColors, Theme } from '../types/theme.js';
import { withAlpha } from '../utils/color.js';

/**
 * A monospaced face every system has, for figures set as in a printed price
 * table: `font: { family: MONO_FONT_FAMILY }` on a chart. It was the chart's
 * default through 1.x; the default is `FIGURES_FONT_FAMILY` now.
 */
export const MONO_FONT_FAMILY = "'Cascadia Mono', 'SF Mono', ui-monospace, Menlo, Consolas, monospace";

/**
 * The chart's own type, on the axes, in the legend and on the tags: sans
 * faces every system has whose digits are one width as they come (Segoe UI,
 * Roboto, Helvetica Neue, Arial), so prices down an axis line up. It is the
 * face the widget's default look sets its figures in. San Francisco is left
 * out on purpose: its digits are not one width, and a canvas cannot ask for
 * tabular figures.
 */
export const FIGURES_FONT_FAMILY = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/**
 * Each system's own sans face, San Francisco on Apple systems, for words and
 * for figures that need not line up: the airy look's axes and legend
 * (`chart.setFont({ family: SANS_FONT_FAMILY })`). Where San Francisco is the
 * face, digits are of different widths unless the page sets
 * `font-variant-numeric: tabular-nums` on the chart's element.
 */
export const SANS_FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/** Graphite's: its small size is the chrome's small size, 12, so a figure on the chart is the size of one beside it. */
const GRAPHITE_FONT = { family: FIGURES_FONT_FAMILY, sizeSmall: 12, sizeMedium: 13, sizeLarge: 15 };

/** Three sizes a third of φ apart (11, 13, 15), as the widget's type scale climbs. */
const DEFAULT_FONT = {
  family: FIGURES_FONT_FAMILY,
  sizeSmall: 11,
  sizeMedium: 13,
  sizeLarge: 15,
};

/**
 * TradeCanvas palette. Themes pick their own candle colours for their
 * background; everything drawn on top of either theme (indicators, orders,
 * signals, drawings) uses the theme-neutral values below, which keep at
 * least 3:1 contrast on both the dark ink and the light paper. `amber` is
 * the brand accent for dark surfaces (2:1 on paper); light surfaces use
 * `ochre` instead.
 */
export const TC_PALETTE = {
  /** Brand amber, for marks on dark surfaces. */
  amber: '#f2a93b',
  /** Rising / bullish, legible on dark and light. */
  up: '#1c9e6d',
  /** Falling / bearish, legible on dark and light. */
  down: '#e8505b',
  /** Amber deep enough for white backgrounds; auto-coloured series use it. */
  ochre: '#c07c12',
  /** Secondary series, signal lines. */
  blue: '#4688fa',
  violet: '#9c73f8',
  cyan: '#1398a8',
  rose: '#e25592',
  /** Zero lines, neutral guides. */
  neutral: '#7d8696',
  /** Ink ground of the dark theme. */
  ink: '#131416',
} as const;

/**
 * How strongly volume bars show: the candle colour at this opacity, so they
 * read as a backdrop under the candles rather than a second chart.
 */
export const VOLUME_ALPHA = 0.22;

/** The volume bar colour for a candle colour. */
export function volumeColor(candleColor: string): string {
  return withAlpha(candleColor, VOLUME_ALPHA);
}

/**
 * The built-in themes are paper and ink: an off-white and an off-black, never
 * pure, so text doesn't glare; grey for everything that is normal; colour
 * only where it means something (up, down, your orders). Volume is the ink at
 * low strength, lighter under falling bars: the candles above already say
 * which way the price went.
 */
const PAPER = '#fbfaf6';
const PAPER_INK = '#1b1d21';
const NIGHT = '#131416';
const NIGHT_INK = '#e6e3dc';
const LIGHT_UP = '#1f7a5c';
const LIGHT_DOWN = '#b8423f';
const DARK_UP = '#4fae8a';
const DARK_DOWN = '#e2706b';
/**
 * The crosshair is the ink faded into the ground, mixed rather than
 * translucent: bar tints and guides drawn in it at their own opacity keep
 * their strength. 3:1 on the ground, quiet beside the data.
 */
const NIGHT_CROSSHAIR = '#6a6966';
const PAPER_CROSSHAIR = '#8d8a84';

/**
 * The price limits on ink: bright magenta, cyan and gold, the colours a
 * price board marks the ceiling, floor and reference with; each reads at 5:1
 * or more there. Themes without limit colours of their own take these.
 */
export const DARK_PRICE_LIMITS: PriceLimitColors = { ceiling: '#FF00FF', floor: '#00FFFF', reference: '#FFD700' };

/** The same hues deep enough for paper: 4.5:1 or more on it, as text needs. */
export const LIGHT_PRICE_LIMITS: PriceLimitColors = { ceiling: '#a21caf', floor: '#0e7490', reference: '#8a6a00' };

/** Order in which overlay indicators are coloured when no colour is given. */
export const TC_SERIES_COLORS: readonly string[] = [
  TC_PALETTE.blue,
  TC_PALETTE.ochre,
  TC_PALETTE.violet,
  TC_PALETTE.cyan,
  TC_PALETTE.rose,
];

export const DARK_THEME: Theme = {
  name: 'dark',
  background: NIGHT,
  text: NIGHT_INK,
  textSecondary: '#8d8b86',
  grid: '#232429',
  crosshair: NIGHT_CROSSHAIR,
  candleUp: DARK_UP,
  candleDown: DARK_DOWN,
  candleUpWick: DARK_UP,
  candleDownWick: DARK_DOWN,
  lineColor: NIGHT_INK,
  areaTopColor: withAlpha(NIGHT_INK, 0.14),
  areaBottomColor: withAlpha(NIGHT_INK, 0),
  volumeUp: withAlpha(NIGHT_INK, 0.14),
  volumeDown: withAlpha(NIGHT_INK, 0.08),
  axisLine: '#2a2b2f',
  axisLabel: '#a9a6a0',
  axisLabelBackground: '#232427',
  font: DEFAULT_FONT,
  priceLimits: DARK_PRICE_LIMITS,
};

export const LIGHT_THEME: Theme = {
  name: 'light',
  background: PAPER,
  text: PAPER_INK,
  textSecondary: '#6b6f76',
  grid: '#ece8df',
  crosshair: PAPER_CROSSHAIR,
  candleUp: LIGHT_UP,
  candleDown: LIGHT_DOWN,
  candleUpWick: LIGHT_UP,
  candleDownWick: LIGHT_DOWN,
  lineColor: PAPER_INK,
  areaTopColor: withAlpha(PAPER_INK, 0.12),
  areaBottomColor: withAlpha(PAPER_INK, 0),
  volumeUp: withAlpha(PAPER_INK, 0.13),
  volumeDown: withAlpha(PAPER_INK, 0.08),
  axisLine: '#cfcac0',
  axisLabel: '#4a4e57',
  axisLabelBackground: '#eeebe3',
  font: DEFAULT_FONT,
  priceLimits: LIGHT_PRICE_LIMITS,
};

/**
 * The widget's Modern look in colour: a code editor's grounds (Dark Modern
 * and Light Modern), its greys for the axes and the grid, and candles in the
 * market's teal and red, the same in both. Volume is the ink at low strength,
 * as in the themes above. Named `'dark'` and `'light'`: they are the dark and
 * light of their look, and the colours a user changes are kept by those names.
 */
const EDITOR_NIGHT = '#1f1f1f';
const EDITOR_NIGHT_INK = '#cccccc';
const EDITOR_DAY = '#ffffff';
const EDITOR_DAY_INK = '#3b3b3b';
/** The market's colours: candles, not text (as text they are shaded to read). */
const MARKET_UP = '#089981';
const MARKET_DOWN = '#f23645';

export const MODERN_DARK_THEME: Theme = {
  name: 'dark',
  background: EDITOR_NIGHT,
  text: EDITOR_NIGHT_INK,
  textSecondary: '#9d9d9d',
  grid: '#262626',
  // 3.2:1 on the ground, quiet beside the data.
  crosshair: '#6e6e6e',
  candleUp: MARKET_UP,
  candleDown: MARKET_DOWN,
  candleUpWick: MARKET_UP,
  candleDownWick: MARKET_DOWN,
  lineColor: EDITOR_NIGHT_INK,
  areaTopColor: withAlpha(EDITOR_NIGHT_INK, 0.14),
  areaBottomColor: withAlpha(EDITOR_NIGHT_INK, 0),
  volumeUp: withAlpha(EDITOR_NIGHT_INK, 0.14),
  volumeDown: withAlpha(EDITOR_NIGHT_INK, 0.08),
  axisLine: '#2b2b2b',
  axisLabel: '#9d9d9d',
  axisLabelBackground: '#2b2b2b',
  font: DEFAULT_FONT,
  priceLimits: DARK_PRICE_LIMITS,
};

export const MODERN_LIGHT_THEME: Theme = {
  name: 'light',
  background: EDITOR_DAY,
  text: EDITOR_DAY_INK,
  textSecondary: '#616161',
  grid: '#f0f0f0',
  // 3.4:1 on the ground.
  crosshair: '#8a8a8a',
  candleUp: MARKET_UP,
  candleDown: MARKET_DOWN,
  candleUpWick: MARKET_UP,
  candleDownWick: MARKET_DOWN,
  lineColor: EDITOR_DAY_INK,
  areaTopColor: withAlpha(EDITOR_DAY_INK, 0.12),
  areaBottomColor: withAlpha(EDITOR_DAY_INK, 0),
  volumeUp: withAlpha(EDITOR_DAY_INK, 0.13),
  volumeDown: withAlpha(EDITOR_DAY_INK, 0.08),
  axisLine: '#e5e5e5',
  axisLabel: '#616161',
  axisLabelBackground: '#f2f2f2',
  font: DEFAULT_FONT,
  priceLimits: LIGHT_PRICE_LIMITS,
};

/**
 * The widget's Graphite look in colour, its default: graphite grounds with no hue of their own,
 * so that the only colours on the chart are the market's. The candles are a teal and a coral
 * that read on the ground as shapes (8:1 and 6:1 at night; 4:1 and 4.4:1 by day, each its own
 * shade); the axes and the grid are the ground's own greys. Named `'dark'` and `'light'`, as
 * Modern's are.
 */
const GRAPHITE_NIGHT = '#131416';
const GRAPHITE_NIGHT_INK = '#e8e9eb';
const GRAPHITE_DAY = '#ffffff';
const GRAPHITE_DAY_INK = '#1a1c20';
const GRAPHITE_NIGHT_UP = '#2fc29a';
const GRAPHITE_NIGHT_DOWN = '#f2665c';
const GRAPHITE_DAY_UP = '#0b8f6f';
const GRAPHITE_DAY_DOWN = '#d93f45';

export const GRAPHITE_DARK_THEME: Theme = {
  name: 'dark',
  background: GRAPHITE_NIGHT,
  text: GRAPHITE_NIGHT_INK,
  textSecondary: '#90939b',
  grid: '#1d1f22',
  // 3.9:1 on the ground, quiet beside the data.
  crosshair: '#6f737b',
  candleUp: GRAPHITE_NIGHT_UP,
  candleDown: GRAPHITE_NIGHT_DOWN,
  candleUpWick: GRAPHITE_NIGHT_UP,
  candleDownWick: GRAPHITE_NIGHT_DOWN,
  lineColor: GRAPHITE_NIGHT_INK,
  areaTopColor: withAlpha(GRAPHITE_NIGHT_INK, 0.14),
  areaBottomColor: withAlpha(GRAPHITE_NIGHT_INK, 0),
  volumeUp: withAlpha(GRAPHITE_NIGHT_INK, 0.14),
  volumeDown: withAlpha(GRAPHITE_NIGHT_INK, 0.08),
  axisLine: '#2a2c31',
  // 9:1: the scale is read all day, a step over the quieter text.
  axisLabel: '#b0b3ba',
  axisLabelBackground: '#2b2d33',
  font: GRAPHITE_FONT,
  valueTagsOutlined: true,
  crosshairChange: true,
  priceLimits: DARK_PRICE_LIMITS,
};

export const GRAPHITE_LIGHT_THEME: Theme = {
  name: 'light',
  background: GRAPHITE_DAY,
  text: GRAPHITE_DAY_INK,
  textSecondary: '#5f6570',
  grid: '#eef0f2',
  // 3.3:1 on the ground.
  crosshair: '#8a8e96',
  candleUp: GRAPHITE_DAY_UP,
  candleDown: GRAPHITE_DAY_DOWN,
  candleUpWick: GRAPHITE_DAY_UP,
  candleDownWick: GRAPHITE_DAY_DOWN,
  lineColor: GRAPHITE_DAY_INK,
  areaTopColor: withAlpha(GRAPHITE_DAY_INK, 0.12),
  areaBottomColor: withAlpha(GRAPHITE_DAY_INK, 0),
  volumeUp: withAlpha(GRAPHITE_DAY_INK, 0.13),
  volumeDown: withAlpha(GRAPHITE_DAY_INK, 0.08),
  axisLine: '#dfe1e5',
  axisLabel: '#454a53',
  axisLabelBackground: '#eceef1',
  font: GRAPHITE_FONT,
  valueTagsOutlined: true,
  crosshairChange: true,
  priceLimits: LIGHT_PRICE_LIMITS,
};

export const DARK_TERMINAL: Theme = {
  name: 'terminal',
  background: '#0E0E0E',
  text: '#C0C0C0',
  textSecondary: '#8A8A8A',
  grid: '#1A1A1A',
  crosshair: '#666666',
  candleUp: '#00FF87',
  candleDown: '#FF3B4D',
  candleUpWick: '#00FF87',
  candleDownWick: '#FF3B4D',
  lineColor: '#3D8BFD',
  areaTopColor: 'rgba(61, 139, 253, 0.3)',
  areaBottomColor: 'rgba(61, 139, 253, 0.0)',
  volumeUp: volumeColor('#00FF87'),
  volumeDown: volumeColor('#FF3B4D'),
  axisLine: '#1A1A1A',
  axisLabel: '#8A8A8A',
  axisLabelBackground: '#1A1A1A',
  font: {
    family: "'Roboto Mono', 'JetBrains Mono', 'SF Mono', Consolas, monospace",
    sizeSmall: 10,
    sizeMedium: 12,
    sizeLarge: 14,
  },
};

/** The volume colours of the presets that draw volume in their candles' colours. */
const PRESET_VOLUME = new Set([DARK_TERMINAL.volumeUp, DARK_TERMINAL.volumeDown]);

/**
 * The volume bars' colours for `theme`: its own `volumeUp` / `volumeDown`,
 * except that a theme spread from a candle-coloured preset with new candle
 * colours (and the preset's volume left in place) gets volume in its new
 * candles' colours. Neutral volume stays neutral whatever the candles.
 */
export function resolveVolumeColors(theme: Pick<Theme, 'candleUp' | 'candleDown' | 'volumeUp' | 'volumeDown'>): { up: string; down: string } {
  const pick = (volume: string, candle: string): string => {
    if (!PRESET_VOLUME.has(volume)) return volume;
    const derived = volumeColor(candle);
    return derived === candle ? volume : derived;
  };
  return { up: pick(theme.volumeUp, theme.candleUp), down: pick(theme.volumeDown, theme.candleDown) };
}

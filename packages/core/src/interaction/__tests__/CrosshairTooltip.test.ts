// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DARK_THEME, LIGHT_THEME, resolveChartTheme } from '@tradecanvas/commons';
import type { OHLCBar } from '@tradecanvas/commons';
import { CrosshairTooltip, formatTooltipTime } from '../CrosshairTooltip.js';

let host: HTMLDivElement;
let tip: CrosshairTooltip;

const card = (): HTMLElement => host.firstElementChild as HTMLElement;
const text = (): string => card().textContent ?? '';
const box = { width: 800, height: 400 };

const bar = (o: Partial<OHLCBar> = {}): OHLCBar => ({
  time: Date.UTC(2026, 2, 4, 14, 5),
  open: 100,
  high: 104,
  low: 99,
  close: 103,
  volume: 1_250_000,
  ...o,
});

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  tip = new CrosshairTooltip();
  tip.create(host);
  tip.setTimezoneOffset(0);
});

afterEach(() => {
  tip.destroy();
  host.remove();
});

describe('CrosshairTooltip', () => {
  it('draws its text without the page’s OpenType features, as the chart’s canvases do', () => {
    host.style.fontFeatureSettings = "'ss01', 'ss03'";
    expect(card().style.fontFeatureSettings).toBe('normal');
    // Its own tabular figures keep the values in columns.
    expect(card().style.fontVariantNumeric).toBe('tabular-nums');
  });

  // Its figures were at 500 and its change at 600: a card of heavy type over a chart of plain figures.
  it('is plain throughout: a figure’s colour says what it is, not its weight', () => {
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box);
    const weights = [card(), ...card().querySelectorAll<HTMLElement>('*')].map((el) => el.style.fontWeight).filter(Boolean);
    expect(weights).toEqual([]);
  });

  it('names the volume as the legend does, in a sentence’s case', () => {
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box);
    expect(card().textContent).toContain('Vol');
    expect(card().textContent).not.toContain('VOL');
  });

  it('is set in the theme’s small size and face: its figures, its labels, its time and its change', () => {
    for (const size of [11, 12, 14]) {
      const theme = { ...DARK_THEME, font: { ...DARK_THEME.font, family: 'Figures, sans-serif', sizeSmall: size } };
      tip.show({ x: 100, y: 100 }, bar(), theme, box);
      expect(card().style.fontSize, String(size)).toBe(`${size}px`);
      expect(card().style.fontFamily).toContain('Figures');
      // Nothing in the card is set in a size of its own.
      const own = [...card().querySelectorAll<HTMLElement>('*')].map((el) => el.style.fontSize).filter(Boolean);
      expect(own, String(size)).toEqual([]);
    }
  });

  it('writes its close and its change at 4.5:1 on the chart’s ground', async () => {
    const { GRAPHITE_LIGHT_THEME, contrastRatio } = await import('@tradecanvas/commons');
    for (const close of [103, 97]) {
      tip.show({ x: 100, y: 100 }, bar({ close }), GRAPHITE_LIGHT_THEME, box, { prevClose: 100 });
      const coloured = [...card().querySelectorAll<HTMLElement>('*')].filter((el) => el.style.color && /\d/.test(el.textContent ?? '') && el.children.length === 0);
      for (const el of coloured) expect(contrastRatio(el.style.color, GRAPHITE_LIGHT_THEME.background)!, el.textContent!).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('shows O/H/L/C, the change from the previous close and the volume', () => {
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box, { prevClose: 102, priceRange: { min: 90, max: 110 } });
    expect(text()).toContain('100.00');
    expect(text()).toContain('104.00');
    expect(text()).toContain('103.00');
    expect(text()).toContain('+0.98%'); // (103 − 102) / 102
    expect(text()).toContain('1.25M');
    expect(tip.isVisible()).toBe(true);
  });

  it('keeps sub-cent prices instead of rounding them to 0.00', () => {
    const tiny = bar({ open: 0.00001234, high: 0.00001301, low: 0.0000119, close: 0.0000127 });
    tip.show({ x: 100, y: 100 }, tiny, DARK_THEME, box, { priceRange: { min: 0.0000115, max: 0.0000135 } });
    // textContent runs the cells together: "…C0.00001270Vol…".
    expect(text()).toContain('C0.00001270');
    expect(text()).not.toMatch(/O0\.00H/);
  });

  it('uses a fixed market precision when one is set', () => {
    tip.setPricePrecision(4);
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box);
    expect(text()).toContain('103.0000');
  });

  it('marks a fall with a minus sign', () => {
    tip.show({ x: 100, y: 100 }, bar({ close: 98 }), DARK_THEME, box, { prevClose: 100 });
    expect(text()).toContain('−2.00%');
  });

  it('flips to the left of the pointer near the price axis', () => {
    tip.show({ x: 760, y: 100 }, bar(), DARK_THEME, box);
    const m = /translate\((-?\d+)px/.exec(card().style.transform);
    expect(Number(m?.[1])).toBeLessThan(760);
  });

  it('recolours when the theme changes, and only then', () => {
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box);
    card().style.background = 'red';
    tip.show({ x: 110, y: 100 }, bar(), DARK_THEME, box);
    expect(card().style.background).toBe('red');
    tip.show({ x: 120, y: 100 }, bar(), LIGHT_THEME, box);
    expect(card().style.background).not.toBe('red');
  });

  it('formats numbers and the date in the chart locale', () => {
    tip.setLocale('de-DE');
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box, { priceRange: { min: 90, max: 110 } });
    expect(text()).toContain('103,00');
    expect(text()).toContain('März');
  });

  it('stays inside the plot rect', () => {
    const plot = { x: 0, y: 0, width: 500, height: 300 };
    tip.show({ x: 490, y: 295 }, bar(), DARK_THEME, box, { plot });
    const [, x, y] = /translate\((-?\d+)px, (-?\d+)px\)/.exec(card().style.transform) ?? [];
    expect(Number(x)).toBeLessThan(490);
    expect(Number(y)).toBeLessThanOrEqual(300);
  });

  // On a phone's plot the card fits on neither side of the pointer: pushed back inside, it lay on the bar it reads.
  it('goes over the pointer, or under it near the top, where the plot has room on neither side', () => {
    const plot = { x: 0, y: 0, width: 260, height: 400 };
    const size = tip as unknown as { width: number; height: number };
    const placed = (pointer: { x: number; y: number }) => {
      tip.show(pointer, bar(), DARK_THEME, box, { plot });
      const [, x, y] = /translate\((-?\d+)px, (-?\d+)px\)/.exec(card().style.transform) ?? [];
      return { left: Number(x), top: Number(y), right: Number(x) + size.width, bottom: Number(y) + size.height };
    };
    const middle = placed({ x: 150, y: 200 });
    expect(middle.bottom).toBeLessThan(200);
    expect(middle.left).toBeGreaterThanOrEqual(0);
    expect(middle.right).toBeLessThanOrEqual(260);
    const top = placed({ x: 150, y: 20 });
    expect(top.top).toBeGreaterThan(20);
  });

  it('keeps the pill readable when the up/down colour is not hex or rgb', () => {
    const theme = { ...DARK_THEME, candleUp: 'oklch(70% 0.15 160)' };
    tip.show({ x: 100, y: 100 }, bar(), theme, box, { prevClose: 100 });
    const pill = [...card().querySelectorAll('div')].find((d) => d.textContent === '+3.00%') as HTMLElement;
    expect(pill.style.background).not.toBe(pill.style.color);
  });

  it('removes its card on destroy', () => {
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box);
    tip.destroy();
    expect(host.childElementCount).toBe(0);
    expect(tip.isVisible()).toBe(false);
  });

  it('hides', () => {
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box);
    tip.hide();
    expect(tip.isVisible()).toBe(false);
    expect(card().style.display).toBe('none');
  });

  // The book's card beside the same pointer keeps off it.
  it('says where its card is while it shows, and nothing once hidden', () => {
    tip.show({ x: 100, y: 100 }, bar(), DARK_THEME, box);
    const at = tip.box()!;
    expect(card().style.transform).toBe(`translate(${at.x}px, ${at.y}px)`);
    expect(at.width).toBeGreaterThan(0);
    expect(at.height).toBeGreaterThan(0);
    tip.hide();
    expect(tip.box()).toBeNull();
  });
});

describe('formatTooltipTime', () => {
  it('shows date and time for intraday bars, in the chart timezone', () => {
    expect(formatTooltipTime(Date.UTC(2026, 2, 4, 14, 5), 0)).toBe('Mar 4 · 14:05');
    expect(formatTooltipTime(Date.UTC(2026, 2, 4, 14, 5), 420)).toBe('Mar 4 · 21:05');
  });

  it('shows the date with the year for daily bars (no 00:00)', () => {
    expect(formatTooltipTime(Date.UTC(2026, 2, 4), 0)).toBe('Mar 4, 2026');
  });

  it('uses the bar spacing: a midnight bar of an hourly series keeps its time', () => {
    expect(formatTooltipTime(Date.UTC(2026, 2, 4), 0, 3_600_000)).toBe('Mar 4 · 00:00');
    expect(formatTooltipTime(Date.UTC(2026, 2, 4), 0, 86_400_000)).toBe('Mar 4, 2026');
  });

  it('adds seconds for sub-minute bars', () => {
    expect(formatTooltipTime(Date.UTC(2026, 2, 4, 14, 5, 30), 0, 5_000)).toBe('Mar 4 · 14:05:30');
  });

  it('formats the date in the chart locale', () => {
    const t = Date.UTC(2026, 9, 1, 5, 0);
    expect(formatTooltipTime(t, 0, 3_600_000, 'vi-VN')).toBe(`${new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(t)} · 05:00`);
    expect(formatTooltipTime(t, 0, 3_600_000, 'vi-VN')).not.toContain('Oct');
  });

  it('falls back to English for an unknown locale tag', () => {
    expect(formatTooltipTime(Date.UTC(2026, 2, 4, 14, 5), 0, 3_600_000, 'not a locale')).toBe('Mar 4 · 14:05');
  });

  it('accepts timestamps in seconds', () => {
    expect(formatTooltipTime(Date.UTC(2026, 2, 4, 14, 5) / 1000, 0)).toBe('Mar 4 · 14:05');
  });

  it('dates a day built at the exchange’s midnight by the exchange’s date, in UTC and in New York', () => {
    // 23 October in Ho Chi Minh City starts at 17:00 UTC on the 22nd.
    const built = Date.UTC(2026, 9, 22, 17);
    expect(formatTooltipTime(built, 'UTC', 86_400_000, 'en-US', undefined, 'Asia/Ho_Chi_Minh')).toBe('Oct 23, 2026');
    expect(formatTooltipTime(built, 'America/New_York', 86_400_000, 'en-US', undefined, 'Asia/Ho_Chi_Minh')).toBe('Oct 23, 2026');
  });

  it('dates a day stamped at 00:00 UTC by the date it names, in New York too', () => {
    expect(formatTooltipTime(Date.UTC(2026, 9, 23), 'America/New_York', 86_400_000)).toBe('Oct 23, 2026');
    // Intraday bars keep the zone shown.
    expect(formatTooltipTime(Date.UTC(2026, 9, 23), 'America/New_York', 3_600_000)).toBe('Oct 22 · 20:00');
  });
});

describe('CrosshairTooltip — volume in Korean units', () => {
  it('writes the volume in 만, 억 and 조 when the numbers are Korean', () => {
    tip.setLocale('ko-KR');
    tip.show({ x: 100, y: 100 }, bar({ volume: 345_000_000 }), DARK_THEME, box);
    expect(text()).toContain('3.45억');
    expect(text()).not.toContain('345.00M');
  });

  it('keeps a coin’s fractional volume under 1만 in Korean, and a dash for none', () => {
    tip.setLocale('ko-KR');
    tip.show({ x: 100, y: 100 }, bar({ volume: 12.5 }), DARK_THEME, box);
    expect(text()).toContain('12.50');
    tip.show({ x: 100, y: 100 }, bar({ volume: 9_999 }), DARK_THEME, box);
    expect(text()).toContain('9,999');
    tip.show({ x: 100, y: 100 }, bar({ volume: NaN }), DARK_THEME, box);
    expect(text()).toContain('—');
  });
});

describe('CrosshairTooltip — up and down colours', () => {
  it('colours the close and the change by the legend’s keys when the candles are hidden', () => {
    const hidden = 'rgba(0, 0, 0, 0)';
    const theme = resolveChartTheme(DARK_THEME, 'candlestick', {
      'series.candlestick.upColor': hidden,
      'series.candlestick.downColor': hidden,
      'legend.upColor': '#00ff00',
      'legend.downColor': '#ff0000',
    });
    tip.show({ x: 100, y: 100 }, bar(), theme, box, { prevClose: 100 });
    const colours = [...card().querySelectorAll<HTMLElement>('*')].map((el) => el.style.color).filter(Boolean);
    expect(colours.filter((c) => c === 'rgb(0, 255, 0)').length).toBeGreaterThanOrEqual(2);
    expect(colours).not.toContain(hidden);
  });
});

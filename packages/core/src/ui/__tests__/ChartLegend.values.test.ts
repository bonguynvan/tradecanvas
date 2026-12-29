import { describe, it, expect, vi, afterEach } from 'vitest';
import type { ViewportState, OHLCBar, DataSeries } from '@tradecanvas/commons';
import { DARK_THEME, resolveChartTheme } from '@tradecanvas/commons';
import { ChartLegend } from '../ChartLegend.js';

/** A plot `width` px wide. */
function viewport(width: number): ViewportState {
  return {
    visibleRange: { from: 0, to: 10 },
    priceRange: { min: 90, max: 110 },
    barWidth: 6,
    barSpacing: 2,
    offset: 0,
    chartRect: { x: 0, y: 0, width, height: 300 },
  };
}

const theme = resolveChartTheme(DARK_THEME, 'candlestick', { 'legend.upColor': '#00ff00', 'legend.downColor': '#ff0000' });
const rise: OHLCBar = { time: 2, open: 100, high: 104, low: 99, close: 103, volume: 1000 };
const fall: OHLCBar = { time: 2, open: 103, high: 104, low: 99, close: 100, volume: 1000 };
const before: OHLCBar = { time: 1, open: 100, high: 101, low: 99, close: 100.5, volume: 1000 };

/** What a draw wrote, each text with its colour; text is 6 px a character. */
function draw(legend: ChartLegend, width: number, data: DataSeries): { text: string; fill: string }[] {
  const drawn: { text: string; fill: string }[] = [];
  const state: Record<string, unknown> = { fillStyle: '' };
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'measureText') return (text: string) => ({ width: text.length * 6 });
      if (key === 'fillText') return (text: string) => { drawn.push({ text, fill: String(target.fillStyle) }); };
      return key in target ? target[key] : vi.fn();
    },
    set(target, key: string, value) { target[key] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
  legend.render(ctx, viewport(width), theme, data);
  return drawn;
}

const texts = (drawn: { text: string }[]) => drawn.map((d) => d.text);
/** A screen worked by a finger, or by a mouse. */
const screen = (touch: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: touch && query === '(pointer: coarse)' }));

afterEach(() => vi.unstubAllGlobals());

describe('ChartLegend: a bar’s values in its colour', () => {
  // The open, the high and the low were in the text's colour and the close alone in the bar's:
  // four figures of one bar read as three plain ones and a coloured one.
  it('writes the open, the high, the low and the close of a rising bar in the colour of a rise', () => {
    const drawn = draw(new ChartLegend(), 900, [before, rise]);
    for (const value of ['100.00', '104.00', '99.00', '103.00']) {
      expect(drawn.find((d) => d.text === value)?.fill, value).toBe('#00ff00');
    }
  });

  it('writes them all in the colour of a fall for a falling bar', () => {
    const drawn = draw(new ChartLegend(), 900, [before, fall]);
    for (const value of ['103.00', '104.00', '99.00', '100.00']) {
      expect(drawn.find((d) => d.text === value)?.fill, value).toBe('#ff0000');
    }
  });

  it('keeps the change in its own colour: a bar that rose from its open may still be under the close before it', () => {
    const under: OHLCBar = { ...rise, open: 99.5, close: 100 };
    const drawn = draw(new ChartLegend(), 900, [before, under]);
    expect(drawn.find((d) => d.text === '100.00')?.fill).toBe('#00ff00');
    expect(drawn.find((d) => d.text.startsWith('-0.50'))?.fill).toBe('#ff0000');
  });

  it('leaves the letters before them in the label’s colour, and the title in the text’s', () => {
    const legend = new ChartLegend();
    legend.setSymbol('BTCUSDT');
    const drawn = draw(legend, 900, [before, rise]);
    expect(drawn.find((d) => d.text === 'O')?.fill).toBe(theme.style?.legend.label);
    expect(drawn.find((d) => d.text === 'BTCUSDT')?.fill).toBe(theme.style?.legend.text);
  });
});

describe('ChartLegend: on a screen worked by a finger', () => {
  // On a phone the four prices took a second line over the candles, for a bar nobody had pointed at.
  /** Too narrow for the title and the four prices on one line; wide enough for the close and the change. */
  const NARROW = 330;
  const titled = () => { const legend = new ChartLegend(); legend.setSymbol('BTCUSDT'); legend.setTimeframe('5m'); return legend; };

  it('shows the close and the change alone where the prices have no room beside the title', () => {
    screen(true);
    const shown = texts(draw(titled(), NARROW, [before, rise]));
    expect(shown).toContain('103.00');
    expect(shown.some((t) => t.startsWith('+2.50'))).toBe(true);
    for (const letter of ['O', 'H', 'L', 'C']) expect(shown, letter).not.toContain(letter);
    expect(shown).not.toContain('104.00');
  });

  it('is one line shorter for it', () => {
    screen(true);
    const brief = titled();
    draw(brief, NARROW, [before, rise]);
    screen(false);
    const whole = titled();
    draw(whole, NARROW, [before, rise]);
    expect(brief.getHeight()).toBeLessThan(whole.getHeight());
  });

  it('ends that line with the volume where it fits', () => {
    screen(true);
    expect(texts(draw(titled(), NARROW, [before, rise]))).toContain('Vol');
  });

  it('leaves the volume out where it does not, rather than give it a line over the candles', () => {
    screen(true);
    /** Room for the title, the close and the change (216 px and the insets), and not for the volume after them. */
    const TIGHT = 250;
    const legend = titled();
    const shown = texts(draw(legend, TIGHT, [before, rise]));
    expect(shown.some((t) => t.startsWith('+2.50'))).toBe(true);
    expect(shown.join(' ')).not.toContain('Vol');
    const oneLine = new ChartLegend();
    oneLine.setConfig({ showOHLC: false, showVolume: false, showSymbol: true });
    oneLine.setSymbol('BTCUSDT');
    draw(oneLine, TIGHT, [before, rise]);
    expect(legend.getHeight()).toBe(oneLine.getHeight());
  });

  it('shows all four again while a bar is under the crosshair, and goes back when it is not', () => {
    screen(true);
    const legend = titled();
    legend.setHoverBar(rise, before);
    expect(texts(draw(legend, NARROW, [before, rise]))).toEqual(expect.arrayContaining(['O', 'H', 'L', 'C', '104.00']));
    legend.setHoverBar(null);
    expect(texts(draw(legend, NARROW, [before, rise]))).not.toContain('O');
  });

  it('shows all four where they fit beside the title, as a tablet has the room for', () => {
    screen(true);
    expect(texts(draw(titled(), 900, [before, rise]))).toEqual(expect.arrayContaining(['O', 'H', 'L', 'C']));
  });

  it('wraps all four as before under a mouse, which a pointer may rest on', () => {
    screen(false);
    expect(texts(draw(titled(), NARROW, [before, rise]))).toEqual(expect.arrayContaining(['O', 'H', 'L', 'C']));
  });

  it('wraps all four where `briefOnTouch` is off', () => {
    screen(true);
    const legend = titled();
    legend.setConfig({ briefOnTouch: false });
    expect(texts(draw(legend, NARROW, [before, rise]))).toEqual(expect.arrayContaining(['O', 'H', 'L', 'C']));
  });

  it('shows all four where there is no page to ask what the screen is', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(texts(draw(titled(), NARROW, [before, rise]))).toEqual(expect.arrayContaining(['O', 'H', 'L', 'C']));
  });
});

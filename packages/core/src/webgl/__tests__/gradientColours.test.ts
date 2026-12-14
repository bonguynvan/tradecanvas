import { describe, it, expect } from 'vitest';
import type { IndicatorFill, IndicatorOutput, IndicatorPlot, IndicatorValue, ViewportState } from '@tradecanvas/commons';
import { createRecorder, type GpuCommand } from '../recorder.js';
import { renderPlots } from '../../indicators/plots.js';

const plot = { x: 0, y: 0, width: 60, height: 100 };

/** Record one step in the plot; the commands and whether it was kept. */
function record(draw: (c: CanvasRenderingContext2D) => void) {
  const rec = createRecorder(1, null);
  const kept = rec.region(plot).step(draw);
  return { kept, commands: rec.commands as GpuCommand[] };
}

describe('a gradient recorded for the GPU reads its colours as Canvas 2D does', () => {
  /** What each call did inside a step, which keeps an error from leaving it. */
  function attempt(calls: Record<string, (c: CanvasRenderingContext2D) => unknown>): Record<string, unknown> {
    const got: Record<string, unknown> = {};
    record((c) => {
      for (const [name, call] of Object.entries(calls)) {
        try { call(c); got[name] = 'ok'; } catch (error) { got[name] = error instanceof Error ? error.name : 'thrown'; }
      }
    });
    return got;
  }

  it('refuses a stop in a colour that can not be read, with an error, as a browser does', () => {
    expect(attempt({
      misspelt: (c) => c.createLinearGradient(0, 0, 0, 10).addColorStop(0, 'blu'),
      empty: (c) => c.createLinearGradient(0, 0, 0, 10).addColorStop(0, ''),
      red: (c) => c.createLinearGradient(0, 0, 0, 10).addColorStop(1, '#ff0000'),
    })).toEqual({ misspelt: 'SyntaxError', empty: 'SyntaxError', red: 'ok' });
  });

  it('refuses a gradient between places that are not on the canvas, as a browser does', () => {
    expect(attempt({
      nan: (c) => c.createLinearGradient(0, Number.NaN, 0, 10),
      infinite: (c) => c.createLinearGradient(0, 0, 0, Number.POSITIVE_INFINITY),
      finite: (c) => c.createLinearGradient(0, 0, 0, 10),
    })).toEqual({ nan: 'TypeError', infinite: 'TypeError', finite: 'ok' });
  });

  it("shades an indicator's band with a colour that is no colour as Canvas 2D does: in the one that can be read", () => {
    // 10 px a bar; values 0 to 100 over y 100 to 0. The band is between 80 and 60.
    const viewport = {
      visibleRange: { from: 0, to: 5 }, priceRange: { min: 0, max: 100 },
      barWidth: 8, barSpacing: 2, offset: 0, chartRect: { x: 0, y: 0, width: 60, height: 100 },
    } as ViewportState;
    const style = { colors: ['#112233', '#445566'], lineWidths: [1.5], opacity: 1, plots: { a: { visible: false }, b: { visible: false } } };
    const plots: IndicatorPlot[] = [{ key: 'a', title: 'A', color: 0 }, { key: 'b', title: 'B', color: 1 }];
    const band: IndicatorFill = {
      between: ['a', 'b'], color: 0, opacity: 1,
      gradient: { top: 'gt', bottom: 'gb', topColor: 'gtc', bottomColor: 'gbc' },
    };
    // Red at the top, and at the bottom a colour a worker refused ('').
    const bar: IndicatorValue = { a: 80, b: 60, gt: 80, gb: 60, gtc: 0, gbc: 1 };
    const output: IndicatorOutput = { values: new Map(), series: [bar, bar, bar], palette: ['#ff0000', ''] };

    const { kept, commands } = record((c) => renderPlots(c, output, viewport, style, plots, [band]));

    expect(kept).toBe(true);
    const paints = commands.flatMap((command) => ('paint' in command ? [command.paint] : []));
    expect(paints.length).toBeGreaterThan(0);
    // Not a gradient that fades out to nothing at its bottom, as the GPU drew it: plain red.
    for (const paint of paints) expect(paint).toEqual({ kind: 'solid', color: [1, 0, 0, 1] });
  });
});

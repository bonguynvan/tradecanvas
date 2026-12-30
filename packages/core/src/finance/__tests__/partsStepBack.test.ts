import { describe, expect, it } from 'vitest';
import { DARK_THEME } from '@tradecanvas/commons';
import { renderPayoff } from '../PayoffRenderer.js';
import { computeSunburstLayout, renderSunburst } from '../SunburstRenderer.js';

interface Drawn {
  name: 'fill' | 'stroke';
  alpha: number;
}

/** A canvas stand-in that keeps each fill and stroke with its strength, and each gradient's ends. */
function recorder(): { ctx: CanvasRenderingContext2D; drawn: Drawn[]; gradients: number[][] } {
  const drawn: Drawn[] = [];
  const gradients: number[][] = [];
  const ctx = new Proxy({ font: '', globalAlpha: 1 } as Record<string | symbol, unknown>, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      if (prop === 'measureText') return (t: string) => ({ width: t.length * 6 });
      if (prop === 'createLinearGradient') {
        return (...ends: number[]) => {
          gradients.push(ends);
          return { addColorStop: () => {} };
        };
      }
      if (prop === 'fill' || prop === 'stroke') return () => void drawn.push({ name: prop, alpha: Number(target.globalAlpha) });
      return () => {};
    },
    set: (target, prop, value) => {
      target[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, drawn, gradients };
}

const measure = (text: string) => text.length * 6;

describe('the parts of a sunburst', () => {
  // Shares whose angles, added up a child at a time, end a hair past the parent's.
  const values = [0.1, 0.2, 0.3, 0.7, 1.1, 2.3, 0.6, 0.9];
  const data = values.map((v, i) => ({ label: `p${i}`, children: values.map((w, j) => ({ label: `c${j}`, value: v * w })) }));

  it('keep a parent whole with every one of its children while it is pointed at', () => {
    const layout = computeSunburstLayout({ data }, 400, 400, DARK_THEME, measure);
    for (const parent of layout.arcs.filter((arc) => arc.depth === 0)) {
      const { ctx, drawn } = recorder();
      const angle = (parent.start + parent.end) / 2;
      const r = layout.inner + layout.ring / 2;
      renderSunburst(ctx, 400, 400, { data, showLabels: false }, DARK_THEME, { x: layout.cx + Math.cos(angle) * r, y: layout.cy + Math.sin(angle) * r }, layout);
      const whole = drawn.filter((d) => d.name === 'fill' && d.alpha === 1).length;
      const dimmed = drawn.filter((d) => d.name === 'fill' && d.alpha < 1).length;
      expect(dimmed, parent.node.label).toBe(layout.arcs.length - 1 - values.length);
      expect(whole).toBeGreaterThanOrEqual(1 + values.length);
    }
  });

  it('are told apart by a hairline where they are too thin for a gap', () => {
    const many = [{ label: 'all', children: Array.from({ length: 300 }, (_, i) => ({ label: `c${i}`, value: 1 })) }];
    const { ctx, drawn } = recorder();
    renderSunburst(ctx, 600, 600, { data: many, showLabels: false }, DARK_THEME, null);
    expect(drawn.filter((d) => d.name === 'stroke').length).toBeGreaterThanOrEqual(300);
  });
});

describe('a payoff in one colour', () => {
  it('fills the loss from its own far edge, as it fills the profit', () => {
    const { ctx, gradients } = recorder();
    renderPayoff(ctx, 400, 300, { legs: [{ type: 'call', side: 'long', strike: 100, premium: 5 }], profitColor: '#0af', lossColor: '#0af' }, DARK_THEME, null);
    expect(gradients).toHaveLength(2);
    for (const [, from, , to] of gradients) expect(Math.abs(from - to)).toBeGreaterThan(10);
  });
});

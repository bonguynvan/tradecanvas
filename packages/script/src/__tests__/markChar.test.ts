import { describe, it, expect } from 'vitest';
import { defineScript, scriptIndicator } from '../index.js';
import type { ShapeOptions } from '../index.js';
import { readDescriptor } from '../worker/readDescriptor.js';

const lettered = defineScript({
  id: 'lettered',
  name: 'Lettered',
  overlay: true,
  setup({ shape }) {
    const buy = shape('Buy', { char: 'B', position: 'belowBar', color: '#00aa00', size: 14 });
    const plain = shape('Plain');
    return (bar) => {
      buy.set(bar.index % 2 === 0);
      plain.set(true);
    };
  },
});
const making = (options: ShapeOptions) => () => scriptIndicator(defineScript({ id: 'b', name: 'B', setup: ({ shape }) => { const s = shape('x', options); return () => void s.set(true); } }));

describe('a mark that is a character', () => {
  it('is declared by the shape, and only by one that names it', () => {
    const [buy, plain] = scriptIndicator(lettered).descriptor.plots!;
    expect(buy).toMatchObject({ key: 's0', kind: 'markers', char: 'B', size: 14, position: 'belowBar' });
    expect('char' in plain).toBe(false);
  });

  it('is a text, and a short one', () => {
    expect(making({ char: 'B' })).not.toThrow();
    // A sign of several units a reader sees as one.
    expect(making({ char: 'é' })).not.toThrow();
    expect(making({ char: 'x'.repeat(33) })).toThrow(/char/);
    expect(making({ char: 7 as unknown as string })).toThrow(/char/);
    // None is no character, and neither is a blank: the shape is drawn.
    for (const char of ['', ' ', '\n']) {
      expect(making({ char })().descriptor.plots![0]).not.toHaveProperty('char');
    }
  });

  it('comes through a worker, which refuses one that is not a short text', () => {
    const from = scriptIndicator(lettered).descriptor;
    expect(readDescriptor(from, 'lettered').plots![0]).toMatchObject({ char: 'B', size: 14 });
    expect(() => readDescriptor({ ...from, plots: [{ ...from.plots![0], char: 7 }] }, 'lettered')).toThrow(/char/);
    expect(() => readDescriptor({ ...from, plots: [{ ...from.plots![0], char: 'x'.repeat(33) }] }, 'lettered')).toThrow(/char/);
  });
});

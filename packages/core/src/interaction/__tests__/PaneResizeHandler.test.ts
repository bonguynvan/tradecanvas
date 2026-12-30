import { describe, it, expect } from 'vitest';
import { PaneResizeHandler } from '../PaneResizeHandler.js';
import type { ResolvedLayout } from '@tradecanvas/commons';

// Main chart 0..400, one bottom panel 400..520 with its divider at the top edge.
const bottomLayout: ResolvedLayout = {
  mainChartRect: { x: 0, y: 0, width: 800, height: 400 },
  panels: [
    {
      config: {
        id: 'rsi',
        position: 'bottom',
        size: 120,
        minSize: 40,
        content: { type: 'indicator', indicatorInstanceId: 'rsi' },
      },
      rect: { x: 0, y: 400, width: 800, height: 120 },
    },
  ],
  dividers: [{ panelId: 'rsi', rect: { x: 0, y: 398, width: 800, height: 4 }, orientation: 'horizontal' }],
};

// A left panel 0..200 with its divider at the right edge.
const leftLayout: ResolvedLayout = {
  mainChartRect: { x: 200, y: 0, width: 600, height: 520 },
  panels: [
    {
      config: { id: 'side', position: 'left', size: 200, minSize: 80, content: { type: 'custom' } },
      rect: { x: 0, y: 0, width: 200, height: 520 },
    },
  ],
  dividers: [{ panelId: 'side', rect: { x: 198, y: 0, width: 4, height: 520 }, orientation: 'vertical' }],
};

describe('PaneResizeHandler', () => {
  it('hit-tests the divider under the pointer', () => {
    const h = new PaneResizeHandler();
    expect(h.hitTest({ x: 400, y: 400 }, bottomLayout)?.panelId).toBe('rsi');
    expect(h.hitTest({ x: 400, y: 200 }, bottomLayout)).toBeNull();
  });

  it('grows a bottom panel when dragging the divider up, shrinks when down', () => {
    const h = new PaneResizeHandler();
    h.configure(() => bottomLayout, () => {});
    expect(h.tryBegin({ x: 400, y: 400 })).toBe(true);
    expect(h.computeSize({ x: 400, y: 370 })).toEqual({ panelId: 'rsi', size: 150 }); // up 30
    expect(h.computeSize({ x: 400, y: 420 })).toEqual({ panelId: 'rsi', size: 100 }); // down 20
  });

  it('move() reports the new size and end() clears the drag', () => {
    const calls: Array<[string, number]> = [];
    const h = new PaneResizeHandler();
    h.configure(() => bottomLayout, (id, size) => calls.push([id, size]));
    h.tryBegin({ x: 400, y: 400 });
    h.move({ x: 400, y: 380 });
    expect(calls).toEqual([['rsi', 140]]);
    expect(h.isActive()).toBe(true);
    h.end();
    expect(h.isActive()).toBe(false);
    expect(h.computeSize({ x: 400, y: 380 })).toBeNull();
  });

  it('does not begin when the pointer misses every divider', () => {
    const h = new PaneResizeHandler();
    h.configure(() => bottomLayout, () => {});
    expect(h.tryBegin({ x: 400, y: 200 })).toBe(false);
  });

  it('hovers ns-resize over a horizontal divider, null elsewhere', () => {
    const h = new PaneResizeHandler();
    h.configure(() => bottomLayout, () => {});
    expect(h.cursorAt({ x: 400, y: 400 })).toBe('ns-resize');
    expect(h.cursorAt({ x: 400, y: 200 })).toBeNull();
  });

  it('handles a vertical (left) divider — ew-resize, drag right grows', () => {
    const h = new PaneResizeHandler();
    h.configure(() => leftLayout, () => {});
    expect(h.cursorAt({ x: 200, y: 260 })).toBe('ew-resize');
    h.tryBegin({ x: 200, y: 260 });
    expect(h.computeSize({ x: 230, y: 260 })).toEqual({ panelId: 'side', size: 230 }); // right 30
  });
});

describe('PaneResizeHandler — a finger’s reach', () => {
  it('takes a divider from farther off when given a wider tolerance', () => {
    const h = new PaneResizeHandler();
    h.configure(() => bottomLayout, () => {});
    expect(h.tryBegin({ x: 400, y: 388 })).toBe(false);
    expect(h.tryBegin({ x: 400, y: 388 }, 12)).toBe(true);
  });
});

describe('PaneResizeHandler: the divider that is lit', () => {
  function handler(): { h: PaneResizeHandler; changes: () => number } {
    const h = new PaneResizeHandler();
    let n = 0;
    h.configure(() => bottomLayout, () => {}, () => { n += 1; });
    return { h, changes: () => n };
  }

  it('is the one under the pointer, and none once the pointer is off it or gone', () => {
    const { h, changes } = handler();
    expect(h.litDivider()).toBeNull();
    h.hover({ x: 400, y: 400 });
    expect(h.litDivider()).toBe('rsi');
    expect(changes()).toBe(1);
    h.hover({ x: 400, y: 200 });
    expect(h.litDivider()).toBeNull();
    h.hover({ x: 400, y: 400 });
    h.hover(null);
    expect(h.litDivider()).toBeNull();
    expect(changes()).toBe(4);
  });

  it('says so only when it changes, not at each move along the divider', () => {
    const { h, changes } = handler();
    h.hover({ x: 100, y: 400 });
    h.hover({ x: 200, y: 400 });
    h.hover({ x: 300, y: 401 });
    expect(changes()).toBe(1);
    h.hover({ x: 300, y: 200 });
    h.hover({ x: 310, y: 210 });
    expect(changes()).toBe(2);
  });

  it('stays lit while it is dragged, wherever the pointer goes, and with no hover before (a finger)', () => {
    const { h, changes } = handler();
    expect(h.tryBegin({ x: 400, y: 390 }, 12)).toBe(true);
    expect(h.litDivider()).toBe('rsi');
    expect(changes()).toBe(1);
    h.move({ x: 400, y: 300 });
    h.hover({ x: 400, y: 300 });
    expect(h.litDivider()).toBe('rsi');
    h.end();
    expect(h.litDivider()).toBeNull();
    expect(changes()).toBe(2);
  });

  it('is still lit after a drag that ends with the pointer on it', () => {
    const { h, changes } = handler();
    h.hover({ x: 400, y: 400 });
    h.tryBegin({ x: 400, y: 400 });
    h.end();
    expect(h.litDivider()).toBe('rsi');
    expect(changes()).toBe(1);
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import type { Theme, ViewportState } from '@tradecanvas/commons';
import { DARK_THEME } from '@tradecanvas/commons';
import { TradingManager } from '../TradingManager.js';
import type { LineButton } from '../lineButtons.js';
import type { TagRect } from '../tradingTags.js';
import { recordingCtx, unitViewport } from '../../drawings/__tests__/fixtures.js';

const theme = DARK_THEME as Theme;
let manager: TradingManager;
let renders: number;

function draw(viewport: ViewportState = unitViewport) {
  const { ctx, texts } = recordingCtx();
  manager.render(ctx, viewport, theme);
  const { buttons } = manager as unknown as { buttons: LineButton[] };
  return { texts, buttons };
}

function axis(): string[] {
  const { ctx, texts } = recordingCtx();
  manager.renderAxisBadges(ctx, unitViewport, theme);
  return texts;
}

/** The middle of a tag as last drawn. */
function middleOf(key: string) {
  const rect = (manager.tagRects() as TagRect[]).find((r) => r.key === key)!;
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

beforeEach(() => {
  manager = new TradingManager();
  // Prices 0–100 over a 100 px plot: y is 100 less the price.
  manager.setPositions([{ id: 'p1', side: 'buy', entryPrice: 60, quantity: 2, stopLoss: 35, takeProfit: 90 }]);
  manager.setOrders([{ id: 'o1', side: 'buy', type: 'limit', price: 10, quantity: 1 }]);
  manager.setCurrentPrice(70);
  renders = 0;
  manager.setRequestRender(() => { renders++; });
});

describe('the prices of orders and positions', () => {
  it('have no tag on the price axis at rest, nor on their lines’ tags', () => {
    const { texts } = draw();
    expect(axis()).toEqual([]);
    expect(manager.axisBadgeLines(unitViewport)).toEqual([]);
    for (const price of ['60.00', '35.00', '90.00', '10.00']) expect(texts).not.toContain(price);
  });

  it('are all on the axis with `axisPrices: "always"`, and a pointed tag does not repeat its own', () => {
    manager.setConfig({ axisPrices: 'always' });
    draw();
    manager.pointAt(middleOf('order:o1'));
    expect(draw().texts).not.toContain('10.00');
    expect(axis()).toHaveLength(4);
  });

  it('are written on the tag pointed at, the others’ left as they were, until the pointer goes', () => {
    for (const [key, price] of [['position:p1', '60.00'], ['stop:p1:stopLoss', '35.00'], ['stop:p1:takeProfit', '90.00'], ['order:o1', '10.00']]) {
      draw();
      manager.pointAt(middleOf(key));
      const { texts } = draw();
      expect(texts.filter((text) => /^\d+\.\d\d$/.test(text)), key).toEqual([price]);
      manager.pointAt(null);
      expect(draw().texts, key).not.toContain(price);
    }
  });

  it('know the pointer is on a tag, for the crosshair not to strike through it', () => {
    draw();
    expect(manager.isOverTag(middleOf('order:o1'))).toBe(true);
    expect(manager.isOverTag({ x: 5, y: 90 })).toBe(false);
  });

  it('move no button of the pointed tag: the press lands on what was pointed at', () => {
    const before = draw().buttons;
    manager.pointAt(middleOf('position:p1'));
    expect(draw().buttons).toEqual(before);
  });

  it('ask for a frame only when the tag pointed at changes', () => {
    draw();
    const at = middleOf('order:o1');
    manager.pointAt(at);
    manager.pointAt({ x: at.x + 1, y: at.y });
    expect(renders).toBe(1);
    manager.pointAt({ x: 5, y: 5 });
    manager.pointAt(null);
    expect(renders).toBe(2);
  });

  it('show on a tag a finger pressed, with no pointer over it before', () => {
    draw();
    manager.onPointerDown(middleOf('order:o1'), unitViewport);
    manager.onPointerUp(middleOf('order:o1'));
    expect(draw().texts).toContain('10.00');
    manager.onPointerDown({ x: 5, y: 25 }, unitViewport);
    expect(draw().texts).not.toContain('10.00');
  });

  it('stand in for the tag’s first words where there is no room beside them, its buttons kept', () => {
    // 21 px of button, 16 of quantity, 64 of words: 101 and the gap. The price is 40 more.
    const narrow = { ...unitViewport, chartRect: { ...unitViewport.chartRect, width: 120 } };
    manager.setPositions([]);
    const before = draw(narrow);
    expect(before.texts).toContain('Buy limit');
    manager.pointAt(middleOf('order:o1'));
    const { texts, buttons } = draw(narrow);
    expect(texts).toEqual(['1', '10.00']);
    expect(buttons).toEqual(before.buttons);
  });

  it('are left off a tag that would be pushed out of the plot, with no words to stand in for', () => {
    const narrow = { ...unitViewport, chartRect: { ...unitViewport.chartRect, width: 70 } };
    manager.setPositions([]);
    manager.setOrders([{ id: 'o1', side: 'buy', type: 'stopLimit', price: 10, stopPrice: 90, quantity: 1 }]);
    const before = draw(narrow).texts;
    expect(before).toContain('STOP');
    manager.pointAt(middleOf('orderStop:o1'));
    expect(draw(narrow).texts).toEqual(before);
  });
});

describe('a line being dragged', () => {
  it('puts its own price on the axis, and no other', () => {
    draw();
    // The stop at y 65, five up: 40.
    manager.onPointerDown({ x: 50, y: 65 }, unitViewport);
    manager.onPointerMove({ x: 50, y: 60 }, unitViewport);
    expect(axis()).toEqual(['40.00']);
    expect(manager.axisTagYs(unitViewport)).toEqual([60]);
    manager.onPointerUp({ x: 50, y: 60 });
    expect(axis()).toEqual([]);
  });

  it('puts both prices of a stop-limit order there when both move, and the stop’s alone when it does', () => {
    manager.setPositions([]);
    manager.setOrders([{ id: 'o1', side: 'buy', type: 'stopLimit', price: 80, stopPrice: 50, quantity: 1 }]);
    draw();
    manager.onPointerDown({ x: 50, y: 20 }, unitViewport);
    manager.onPointerMove({ x: 50, y: 10 }, unitViewport);
    expect(axis().sort()).toEqual(['60.00', '90.00']);
    manager.cancelPointer();
    manager.onPointerDown({ x: 50, y: 50 }, unitViewport);
    manager.onPointerMove({ x: 50, y: 40 }, unitViewport);
    expect(axis()).toEqual(['60.00']);
  });

  it('puts the price of the take-profit level dragged there', () => {
    manager.setOrders([]);
    manager.setPositions([{ id: 'p1', side: 'buy', entryPrice: 40, quantity: 2, takeProfits: [{ price: 60, quantity: 1 }, { price: 80, quantity: 1 }] }]);
    draw();
    manager.onPointerDown({ x: 50, y: 20 }, unitViewport);
    manager.onPointerMove({ x: 50, y: 10 }, unitViewport);
    expect(axis()).toEqual(['90.00']);
  });

  it('keeps the pointed tag while the pointer passes over others', () => {
    draw();
    manager.onPointerDown({ x: 50, y: 65 }, unitViewport);
    manager.onPointerMove({ x: 50, y: 60 }, unitViewport);
    manager.pointAt(middleOf('order:o1'));
    expect(draw().texts).not.toContain('10.00');
  });
});

it('a bracket and an order being placed have their prices on the axis', () => {
  manager.startBracket('buy', 50);
  expect(axis()).toHaveLength(3);
  manager.cancelBracket();
  manager.startOrderDraft('buy', 40);
  expect(axis()).toEqual(['40.00']);
});

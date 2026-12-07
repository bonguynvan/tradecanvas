import { describe, it, expect } from 'vitest';
import { DARK_THEME, type TradingOrder, type ViewportState } from '@tradecanvas/commons';
import { OrderRenderer } from '../OrderRenderer.js';
import { TradingDragHandler } from '../TradingDragHandler.js';
import { priceToY } from '../../viewport/ScaleMapping.js';
import { recordingCtx, unitViewport } from '../../drawings/__tests__/fixtures.js';

const near100: ViewportState = { ...unitViewport, priceRange: { min: 90, max: 110 } };
const order = (more: Partial<TradingOrder>): TradingOrder => ({ id: 'o', side: 'buy', type: 'limit', price: 100, quantity: 2, ...more });
const cellsOf = (o: TradingOrder) => new OrderRenderer().tags([o], near100, {}, null)[0];

// The broker's word on an order showed nowhere: a sent order, a triggered stop and a refused one were drawn as any order on the book.
describe('an order’s state on its tag', () => {
  it('says nothing more for an order working on the book, the state left out or given', () => {
    expect(cellsOf(order({})).cells.map((c) => ('text' in c ? c.text : c.kind))).toEqual(['2', 'Buy limit', 'button']);
    expect(cellsOf(order({ state: 'working' })).cells).toHaveLength(3);
  });

  it('says one was sent, or triggered, after its kind', () => {
    const texts = (o: TradingOrder) => cellsOf(o).cells.filter((c) => c.kind === 'text').map((c) => (c as { text: string }).text);
    expect(texts(order({ state: 'submitted' }))).toEqual(['Buy limit', 'Sent']);
    expect(texts(order({ state: 'triggered' }))).toEqual(['Buy limit', 'Triggered']);
  });

  it('says why one was refused, cut short on the tag', () => {
    const long = 'Margin is insufficient for this order at the price it was triggered';
    const tag = cellsOf(order({ state: 'rejected', rejectReason: long }));
    const text = tag.cells.filter((c) => c.kind === 'text').map((c) => (c as { text: string }).text);
    expect(text[1].startsWith('Rejected: Margin is insufficient')).toBe(true);
    expect(text[1].endsWith('…')).toBe(true);
    expect(text[1].length).toBeLessThanOrEqual('Rejected: '.length + 32);
    expect(cellsOf(order({ state: 'rejected' })).cells.some((c) => c.kind === 'text' && (c as { text: string }).text === 'Rejected')).toBe(true);
  });

  it('cuts a reason by its characters, not halves of one, and writes it on one line', () => {
    const astral = `${'a'.repeat(30)}\u{1F4C8}\u{1F4C9}tail`;
    const cut = cellsOf(order({ state: 'rejected', rejectReason: astral })).cells.map((c) => ('text' in c ? c.text : ''))[2];
    expect(cut).toBe(`Rejected: ${'a'.repeat(30)}\u{1F4C8}…`);
    const lines = cellsOf(order({ state: 'rejected', rejectReason: '  Price\n  out   of band ' })).cells.map((c) => ('text' in c ? c.text : ''))[2];
    expect(lines).toBe('Rejected: Price out of band');
  });

  it('draws the price badge on the axis of one sent or refused faint too', () => {
    const renderer = new OrderRenderer();
    expect(renderer.axisBadges([order({})], near100, {}, null)[0].alpha ?? 1).toBe(1);
    const faint = renderer.axisBadges([order({ state: 'rejected', type: 'stopLimit', stopPrice: 97 })], near100, {}, null);
    expect(faint).toHaveLength(2);
    for (const badge of faint) expect(badge.alpha).toBeLessThan(1);
  });

  it('cannot be dragged while sent or refused: it is not on the book to move', () => {
    expect(cellsOf(order({ state: 'submitted' })).grab).toBeUndefined();
    expect(cellsOf(order({ state: 'rejected' })).grab).toBeUndefined();
    expect(cellsOf(order({ state: 'triggered' })).grab).toBeDefined();
  });

  it('draws the line of one sent or refused faint, and of one working whole', () => {
    const alphaOf = (o: TradingOrder) => {
      const seen: number[] = [];
      const { ctx } = recordingCtx();
      const record = ctx as unknown as { globalAlpha: number; stroke: () => void };
      const stroke = record.stroke?.bind(ctx);
      record.stroke = () => { seen.push(record.globalAlpha ?? 1); stroke?.(); };
      new OrderRenderer().renderLines(ctx, [o], near100, {}, null);
      return seen;
    };
    expect(alphaOf(order({})).every((a) => a === 1)).toBe(true);
    expect(alphaOf(order({ state: 'rejected' })).every((a) => a < 1)).toBe(true);
  });

  it('draws the tag of each', () => {
    const { ctx, texts } = recordingCtx();
    new OrderRenderer().render(ctx, [order({ state: 'triggered' })], near100, DARK_THEME, {}, null);
    expect(texts).toContain('Triggered');
  });
});

describe('a press on the line of an order off the book', () => {
  const press = (o: TradingOrder) => new TradingDragHandler().onPointerDown({ x: 50, y: priceToY(o.price, near100) }, [o], [], near100, 6);
  it('starts no drag of one sent or refused, as it does of one working or triggered', () => {
    expect(press(order({}))).toBe(true);
    expect(press(order({ state: 'triggered' }))).toBe(true);
    expect(press(order({ state: 'submitted' }))).toBe(false);
    expect(press(order({ state: 'rejected' }))).toBe(false);
    expect(new TradingDragHandler().onPointerDown({ x: 50, y: priceToY(97, near100) }, [order({ type: 'stopLimit', stopPrice: 97, state: 'rejected' })], [], near100, 6)).toBe(false);
  });
});

import { describe, it, expect } from 'vitest';
import type { Theme } from '@tradecanvas/commons';
import { DARK_THEME, UI_ICONS } from '@tradecanvas/commons';
import { TAG_GAP, TAG_HEIGHT, drawTags, layoutTags, tagWidth, type TradingTag } from '../tradingTags.js';
import type { LineButton } from '../lineButtons.js';
import { recordingCtx, unitViewport } from '../../drawings/__tests__/fixtures.js';

const theme = DARK_THEME as Theme;
const plot = { left: 0, right: 1000 };
const xs = (places: { x: number }[]) => places.map((p) => p.x);

describe('layoutTags', () => {
  it('ends a tag a gap short of the price axis', () => {
    expect(xs(layoutTags([{ y: 50, width: 100 }], plot))).toEqual([1000 - TAG_GAP - 100]);
  });

  it('keeps tags on lines far enough apart at the axis', () => {
    expect(xs(layoutTags([{ y: 50, width: 100 }, { y: 50 + TAG_HEIGHT + 1, width: 80 }], plot))).toEqual([892, 912]);
  });

  it('moves a tag that would cover another to its left, a gap apart', () => {
    expect(xs(layoutTags([{ y: 50, width: 100 }, { y: 60, width: 80 }], plot))).toEqual([892, 892 - TAG_GAP - 80]);
  });

  it('moves on past every tag it would still cover', () => {
    // The third overlaps the first where it starts, then the second where it lands.
    const placed = xs(layoutTags([{ y: 50, width: 100 }, { y: 60, width: 80 }, { y: 70, width: 60 }], plot));
    expect(placed).toEqual([892, 804, 804 - TAG_GAP - 60]);
  });

  it('stops at the plot’s left edge', () => {
    expect(xs(layoutTags([{ y: 50, width: 600 }, { y: 50, width: 600 }], plot))).toEqual([392, 0]);
  });
});

describe('drawTags', () => {
  const tag: TradingTag = {
    y: 50,
    color: '#1fa874',
    cells: [
      { kind: 'stamp', text: '2' },
      { kind: 'text', text: 'Long' },
      { kind: 'button', icon: UI_ICONS.x, action: { type: 'closePosition', positionId: 'p1' } },
    ],
  };

  it('measures a cell by its text and a button as a square as high as the tag', () => {
    // The fixture's text is 6 px a character; a text cell has 5 px each side.
    const { ctx } = recordingCtx();
    expect(tagWidth(ctx, tag, theme)).toBe((6 + 10) + (24 + 10) + TAG_HEIGHT);
  });

  it('puts a button where its cell is, the tag centred on its line', () => {
    const { ctx } = recordingCtx();
    const buttons: LineButton[] = [];
    drawTags(ctx, [tag], unitViewport, theme, buttons);
    const width = 16 + 34 + TAG_HEIGHT;
    const x = 1000 - TAG_GAP - width;
    expect(buttons).toEqual([{ x: x + 16 + 34, y: 50 - Math.floor(TAG_HEIGHT / 2), size: TAG_HEIGHT, action: tag.cells[2].kind === 'button' ? tag.cells[2].action : null }]);
  });

  it('keeps clear of a strip at the plot’s right edge when given one', () => {
    const { ctx } = recordingCtx();
    const buttons: LineButton[] = [];
    drawTags(ctx, [tag], unitViewport, theme, buttons, [], 19);
    expect(buttons[0].x + buttons[0].size).toBe(1000 - 19 - TAG_GAP);
  });

  it('reports where each tag was drawn, for what is drawn over the plot to keep clear of', () => {
    const { ctx } = recordingCtx();
    const rects: { x: number; y: number; width: number; height: number }[] = [];
    drawTags(ctx, [tag], unitViewport, theme, [], [], 0, rects);
    const width = 16 + 34 + TAG_HEIGHT;
    expect(rects).toEqual([{ x: 1000 - TAG_GAP - width, y: 50 - Math.floor(TAG_HEIGHT / 2), width, height: TAG_HEIGHT }]);
  });

  // A refused order's reason made its tag wider than a phone's plot: it lay off the edge, and its × could not be pressed.
  it('writes the short form of a cell when the tag is wider than the plot, and keeps its buttons', () => {
    const { ctx, texts } = recordingCtx();
    const buttons: LineButton[] = [];
    const long: TradingTag = { ...tag, cells: [tag.cells[0], { kind: 'text', text: 'R'.repeat(200), short: 'Rejected' }, tag.cells[2]] };
    drawTags(ctx, [long], unitViewport, theme, buttons);
    expect(texts).toEqual(['2', 'Rejected']);
    expect(buttons).toHaveLength(1);
  });

  it('keeps the whole text of a cell where the tag fits', () => {
    const { ctx, texts } = recordingCtx();
    drawTags(ctx, [{ ...tag, cells: [tag.cells[0], { kind: 'text', text: 'Rejected: No margin', short: 'Rejected' }] }], unitViewport, theme, []);
    expect(texts).toEqual(['2', 'Rejected: No margin']);
  });

  it('writes the stamp and the text; a button is an icon, not a glyph', () => {
    const { ctx, texts } = recordingCtx();
    drawTags(ctx, [tag], unitViewport, theme, []);
    expect(texts).toEqual(['2', 'Long']);
  });
});

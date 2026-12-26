import { describe, it, expect } from 'vitest';
import { popPlace } from '../WidgetSelectionToolbar.js';

const pop = { width: 132, height: 90 };

describe('where the selection toolbar opens its pop', () => {
  it('opens under the toolbar, from its button, with room there', () => {
    expect(popPlace({ left: 200, top: 100, height: 36 }, pop, { width: 900, height: 500 })).toEqual({ left: 200, top: 142 });
  });

  it('opens above a toolbar low in the chart, where it was cut at the bottom', () => {
    expect(popPlace({ left: 200, top: 430, height: 36 }, pop, { width: 900, height: 500 })).toEqual({ left: 200, top: 430 - 6 - 90 });
  });

  it('stays inside a narrow chart, where it was cut at the right', () => {
    expect(popPlace({ left: 250, top: 100, height: 36 }, pop, { width: 320, height: 500 }).left).toBe(320 - 132 - 4);
    expect(popPlace({ left: -20, top: 100, height: 36 }, pop, { width: 320, height: 500 }).left).toBe(4);
  });

  it('stays under with room on neither side: its top, with the first choices, is the part in sight', () => {
    expect(popPlace({ left: 10, top: 40, height: 36 }, pop, { width: 320, height: 120 }).top).toBe(82);
  });

  it('is left under its button in a chart not laid out', () => {
    expect(popPlace({ left: 250, top: 430, height: 36 }, pop, { width: 0, height: 0 })).toEqual({ left: 250, top: 472 });
  });
});

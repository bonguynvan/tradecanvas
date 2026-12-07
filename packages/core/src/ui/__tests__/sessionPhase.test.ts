import { describe, it, expect } from 'vitest';
import { readSessionPhase, stopsMarketOrders, SESSION_PHASES } from '@tradecanvas/commons';

describe('readSessionPhase', () => {
  it('takes a phase by its name, or with what the host knows of it', () => {
    expect(readSessionPhase('halted')).toEqual({ phase: 'halted' });
    expect(readSessionPhase({ phase: 'maintenance', reason: '  Weekly upgrade ', until: 1_700_000_000_000 }))
      .toEqual({ phase: 'maintenance', reason: 'Weekly upgrade', until: 1_700_000_000_000 });
  });

  it('reads a phase it does not know, or none, as not given', () => {
    expect(readSessionPhase(null)).toBeNull();
    expect(readSessionPhase(undefined)).toBeNull();
    expect(readSessionPhase('lunch' as never)).toBeNull();
    expect(readSessionPhase({ phase: 'paused' } as never)).toBeNull();
  });

  it('drops an empty reason and an end that is not a time', () => {
    expect(readSessionPhase({ phase: 'halted', reason: '   ', until: Number.NaN })).toEqual({ phase: 'halted' });
  });

  it('knows every phase it names', () => {
    for (const phase of SESSION_PHASES) expect(readSessionPhase(phase)?.phase).toBe(phase);
  });
});

describe('stopsMarketOrders', () => {
  it('is true while trading is halted or the venue is in maintenance, and only then', () => {
    expect(SESSION_PHASES.filter((p) => stopsMarketOrders(p))).toEqual(['halted', 'maintenance']);
    expect(stopsMarketOrders(null)).toBe(false);
  });
});

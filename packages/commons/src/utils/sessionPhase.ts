import type { SessionPhase, SessionPhaseInfo } from '../types/symbol.js';

/** Every session phase, in the order of a trading day. */
export const SESSION_PHASES: readonly SessionPhase[] = ['premarket', 'auction', 'regular', 'postmarket', 'overnight', 'closed', 'halted', 'maintenance'];

/**
 * A session phase as the host gave it, by its name or with its reason and
 * end: null for none, and for a phase not known (the hours on the symbol
 * say instead). An empty reason and an end that is not a time are dropped.
 */
export function readSessionPhase(given: SessionPhaseInfo | SessionPhase | null | undefined): SessionPhaseInfo | null {
  const info = typeof given === 'string' ? { phase: given } : given;
  if (!info || !SESSION_PHASES.includes(info.phase)) return null;
  const reason = typeof info.reason === 'string' ? info.reason.trim() : '';
  const until = typeof info.until === 'number' && Number.isFinite(info.until) ? info.until : undefined;
  return { phase: info.phase, ...(reason ? { reason } : {}), ...(until !== undefined ? { until } : {}) };
}

/** Whether a market order cannot trade in `phase`: trading halted, or the venue in maintenance. */
export function stopsMarketOrders(phase: SessionPhase | null | undefined): boolean {
  return phase === 'halted' || phase === 'maintenance';
}

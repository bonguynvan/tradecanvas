import type { SessionPhase, SessionPhaseInfo } from '@tradecanvas/commons';
import { fill, type MessageKey, type Translator } from './i18n.js';
import type { MarketBadgeState } from './WidgetStatusBar.js';

/** Each phase's word: the regular hours and closed say what the status bar says by the hours. */
const PHASE_WORDS: Record<SessionPhase, MessageKey> = {
  regular: 'statusBar.marketOpen',
  premarket: 'session.premarket',
  postmarket: 'session.postmarket',
  overnight: 'session.overnight',
  auction: 'session.auction',
  closed: 'statusBar.marketClosed',
  halted: 'session.halted',
  maintenance: 'session.maintenance',
};

/** The status bar's dot for each phase: trading, outside the regular hours, stopped, or shut. */
const PHASE_STATES: Record<SessionPhase, MarketBadgeState> = {
  regular: 'open',
  premarket: 'extended',
  postmarket: 'extended',
  overnight: 'extended',
  auction: 'extended',
  closed: 'closed',
  halted: 'halted',
  maintenance: 'halted',
};

/** The phases a feed tells prices in: in the others (an auction, closed, halted, down) a quiet feed is expected. */
const PRICED_PHASES: ReadonlySet<SessionPhase> = new Set(['regular', 'premarket', 'postmarket', 'overnight']);

/** A session phase as the widget says it: its dot, its word, and in full with its reason and end ("Halted: Volatility pause · until 10:15"). */
export interface SessionPhaseText {
  state: MarketBadgeState;
  word: string;
  full: string;
}

/** How `info` is said; `time` writes its end as a time of day in the zone the chart shows. */
export function sessionPhaseText(info: SessionPhaseInfo, t: Translator, time: (ms: number) => string): SessionPhaseText {
  const word = t(PHASE_WORDS[info.phase]);
  const said = info.reason ? `${word}: ${info.reason}` : word;
  const full = info.until !== undefined ? `${said} · ${fill(t('session.until'), { time: time(info.until) })}` : said;
  return { state: PHASE_STATES[info.phase], word, full };
}

/** Whether prices are told in `phase`: a feed quiet in it has stalled. */
export function phaseTellsPrices(phase: SessionPhase): boolean {
  return PRICED_PHASES.has(phase);
}

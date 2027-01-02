import { describe, it, expect } from 'vitest';
import { computeRiskMetrics } from '../RiskMetrics.js';
import type { ClosedTrade, EquityPoint } from '../types.js';

function curve(values: number[], stepMs = 86_400_000): EquityPoint[] {
  return values.map((v, i) => ({
    time: i * stepMs,
    equity: v,
    cash: v,
    positionValue: 0,
    unrealizedPnl: 0,
    realizedPnl: 0,
  }));
}

function trade(pnl: number): ClosedTrade {
  return {
    entryTime: 0,
    exitTime: 1,
    side: 'long',
    quantity: 1,
    entryPrice: 100,
    exitPrice: 100 + pnl,
    pnl,
    pnlPct: pnl / 100,
    commission: 0,
  };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONDAY = Date.UTC(2026, 0, 5);

/** A curve that goes up and down at the given times. */
function curveAt(times: number[]): EquityPoint[] {
  return curve(times.map((_, i) => 10_000 + i + 40 * Math.sin(i))).map((p, i) => ({ ...p, time: times[i] }));
}

/** Bars of one length from `start` o'clock for `hours`, on the days of the week given (Monday is 0). */
function sessions(step: number, start: number, hours: number, days: number, week = [0, 1, 2, 3, 4]): number[] {
  const times: number[] = [];
  for (let day = 0; day < days; day++) {
    if (!week.includes(day % 7)) continue;
    const open = MONDAY + day * DAY + start * HOUR;
    for (let t = open; t < open + hours * HOUR; t += step) times.push(t);
  }
  return times;
}

/** The periods a year the metrics were annualized by, from Sharpe and from Sortino. */
function annualizedBy(times: number[]): number {
  const points = curveAt(times);
  const auto = computeRiskMetrics(10_000, points, []);
  const once = computeRiskMetrics(10_000, points, [], { periodsPerYear: 1 });
  const fromSharpe = (auto.sharpe / once.sharpe) ** 2;
  expect((auto.sortino / once.sortino) ** 2).toBeCloseTo(fromSharpe, 4);
  return fromSharpe;
}

describe('periods per year, read from the times', () => {
  it.each([
    ['1m', MINUTE, 525_600],
    ['3m', 3 * MINUTE, 175_200],
    ['5m', 5 * MINUTE, 105_120],
    ['15m', 15 * MINUTE, 35_040],
    ['30m', 30 * MINUTE, 17_520],
    ['1h', HOUR, 8_760],
    ['2h', 2 * HOUR, 4_380],
    ['4h', 4 * HOUR, 2_190],
    ['12h', 12 * HOUR, 730],
  ])('counts every %s bar of a market open around the clock', (_, step, expected) => {
    expect(annualizedBy(Array.from({ length: 300 }, (_, i) => MONDAY + i * step))).toBeCloseTo(expected, 3);
    // A handful of bars is enough.
    expect(annualizedBy(Array.from({ length: 5 }, (_, i) => MONDAY + i * step))).toBeCloseTo(expected, 3);
  });

  it.each([
    ['1m', MINUTE, 390],
    ['5m', 5 * MINUTE, 78],
    ['15m', 15 * MINUTE, 26],
    ['30m', 30 * MINUTE, 13],
    ['1h', HOUR, 7],
    ['4h', 4 * HOUR, 2],
  ])("counts a stock's %s bars on 252 days", (_, step, perDay) => {
    for (const days of [2, 5, 8, 30]) {
      expect(annualizedBy(sessions(step, 14.5, 6.5, days))).toBeCloseTo(perDay * 252, 3);
    }
  });

  it('leaves out a first and a last day that are cut short', () => {
    const times = sessions(5 * MINUTE, 14.5, 6.5, 5);
    expect(annualizedBy(times.slice(70, -70))).toBeCloseTo(78 * 252, 3);
    // Three days, 20 and 30 bars of 78 on the outer two.
    expect(annualizedBy(sessions(5 * MINUTE, 14.5, 6.5, 3).slice(58, -48))).toBeCloseTo(78 * 252, 3);
    // With two days there is no other day to go by: the fuller one counts.
    expect(annualizedBy(times.slice(40, 2 * 78))).toBeCloseTo(78 * 252, 3);
  });

  it('reads 4h bars that start and end in the middle of a day, where most gaps are nights', () => {
    expect(annualizedBy(sessions(4 * HOUR, 14.5, 6.5, 12).slice(1, -1))).toBeCloseTo(2 * 252, 3);
  });

  it('is not thrown off by a short or a long session', () => {
    const week = sessions(5 * MINUTE, 14.5, 6.5, 12);
    const closesEarly = (day: number) => (t: number) => t < MONDAY + day * DAY + 18 * HOUR || t >= MONDAY + (day + 1) * DAY;
    const opensEarly = (day: number) => sessions(5 * MINUTE, 9, 5.5, 1).map((t) => t + day * DAY);
    for (const short of [1, 2, 4, 7]) {
      for (const long of [3, 8]) {
        const times = [...week.filter(closesEarly(short)), ...opensEarly(long)].sort((a, b) => a - b);
        expect(annualizedBy(times)).toBeCloseTo(78 * 252, 3);
      }
    }
  });

  it('is not thrown off by one point between two bars', () => {
    const times = Array.from({ length: 300 }, (_, i) => MONDAY + i * HOUR);
    expect(annualizedBy([...times, times[299] + 7 * MINUTE])).toBeCloseTo(8_760, 3);
  });

  it('reads a session with a break, and one that crosses midnight UTC', () => {
    const tokyo = [...sessions(5 * MINUTE, 0, 2.5, 12), ...sessions(5 * MINUTE, 3.5, 2.5, 12)].sort((a, b) => a - b);
    expect(annualizedBy(tokyo)).toBeCloseTo(60 * 252, 3);
    const sydney = sessions(HOUR, 23, 6, 21, [6, 0, 1, 2, 3]);
    expect(annualizedBy(sydney)).toBeCloseTo(6 * 252, 3);
  });

  it('counts whole days for a market that only closes at weekends', () => {
    expect(annualizedBy(sessions(HOUR, 0, 24, 15))).toBeCloseTo(24 * 252, 3);
  });

  it('keeps to the clock when a market that never closes has bars missing', () => {
    const times = Array.from({ length: 2_000 }, (_, i) => MONDAY + i * 5 * MINUTE);
    expect(annualizedBy(times.filter((_, i) => i % 20 !== 7 && (i < 500 || i > 560)))).toBeCloseTo(105_120, 3);
  });

  it('ignores points that share a time', () => {
    const times = Array.from({ length: 200 }, (_, i) => MONDAY + Math.floor(i / 2) * 5 * MINUTE);
    expect(annualizedBy(times)).toBeCloseTo(105_120, 3);
    expect(annualizedBy(Array.from({ length: 9 }, () => MONDAY))).toBeCloseTo(252, 3);
  });

  it('keeps 252 for daily bars, 52 for weekly and 12 for monthly', () => {
    expect(annualizedBy(Array.from({ length: 60 }, (_, i) => MONDAY + i * DAY))).toBeCloseTo(252, 3);
    expect(annualizedBy(sessions(DAY, 0, 24, 60))).toBeCloseTo(252, 3);
    expect(annualizedBy(Array.from({ length: 60 }, (_, i) => MONDAY + i * 7 * DAY))).toBeCloseTo(52, 3);
    expect(annualizedBy(Array.from({ length: 24 }, (_, i) => Date.UTC(2024, i, 1)))).toBeCloseTo(12, 3);
  });

  it('takes the periods given over the times', () => {
    const points = curveAt(sessions(5 * MINUTE, 14.5, 6.5, 1));
    const given = computeRiskMetrics(10_000, points, [], { periodsPerYear: 78 * 252 });
    const once = computeRiskMetrics(10_000, points, [], { periodsPerYear: 1 });
    expect((given.sharpe / once.sharpe) ** 2).toBeCloseTo(78 * 252, 3);
  });
});

describe('computeRiskMetrics', () => {
  it('returns zeros for an empty curve', () => {
    const m = computeRiskMetrics(10_000, [], []);
    expect(m.sharpe).toBe(0);
    expect(m.trades).toBe(0);
  });

  it('computes positive return for upward equity curve', () => {
    const m = computeRiskMetrics(10_000, curve([10_000, 10_500, 11_000, 11_500]), []);
    expect(m.totalReturn).toBe(1500);
    expect(m.totalReturnPct).toBeCloseTo(0.15);
  });

  it('captures max drawdown', () => {
    const m = computeRiskMetrics(10_000, curve([10_000, 12_000, 11_000, 9_000, 10_500]), []);
    expect(m.maxDrawdown).toBe(3000);
    expect(m.maxDrawdownPct).toBeCloseTo(0.25);
  });

  // A growing account: the late fall from 1000 to 800 costs more money (200)
  // than the early one from 100 to 50, but it is a smaller share of its peak.
  const GROWING = [100, 50, 100, 400, 1000, 800, 1200];

  it('measures the deepest percentage fall, not the percent of the largest fall in money', () => {
    const m = computeRiskMetrics(100, curve(GROWING), []);
    expect(m.maxDrawdownPct).toBeCloseTo(0.5);
  });

  it('keeps max drawdown as the largest fall in money', () => {
    const m = computeRiskMetrics(100, curve(GROWING), []);
    expect(m.maxDrawdown).toBe(200);
  });

  it('divides CAGR by the deepest percentage fall for Calmar', () => {
    const YEAR = 365 * 86_400_000;
    // Six steps of a third of a year: two years, so CAGR stays moderate.
    const m = computeRiskMetrics(100, curve(GROWING, YEAR / 3), []);
    expect(m.calmar).toBeCloseTo(m.cagr / 0.5);
  });

  it('measures a fall with no recovery from the first peak', () => {
    const m = computeRiskMetrics(10_000, curve([10_000, 8_000, 9_000, 4_500]), []);
    expect(m.maxDrawdown).toBe(5_500);
    expect(m.maxDrawdownPct).toBeCloseTo(0.55);
  });

  it('reports no drawdown on a curve that only rises', () => {
    const m = computeRiskMetrics(100, curve([100, 110, 120, 130]), []);
    expect(m.maxDrawdown).toBe(0);
    expect(m.maxDrawdownPct).toBe(0);
    expect(m.calmar).toBe(0);
  });

  it('summarizes win rate and profit factor over trades', () => {
    const trades = [trade(100), trade(-50), trade(200), trade(-30), trade(80)];
    const m = computeRiskMetrics(10_000, curve([10_000, 10_300]), trades);
    expect(m.trades).toBe(5);
    expect(m.winRate).toBeCloseTo(3 / 5);
    expect(m.averageWin).toBeCloseTo(380 / 3);
    expect(m.averageLoss).toBeCloseTo(40);
    expect(m.profitFactor).toBeCloseTo(380 / 80);
  });

  it('produces a positive sharpe on monotonic gains', () => {
    const m = computeRiskMetrics(
      10_000,
      curve([10_000, 10_100, 10_200, 10_300, 10_400, 10_500]),
      [],
    );
    expect(m.sharpe).toBeGreaterThan(0);
  });

  it('treats profit factor with no losses correctly', () => {
    const trades = [trade(100), trade(50)];
    const m = computeRiskMetrics(10_000, curve([10_000, 10_150]), trades);
    expect(m.profitFactor).toBe(Infinity);
  });

  // A trade that closed at 0 is neither a win nor a loss: +10, -10 and 0
  // average 0 per trade, not -3.33.
  it('counts a break-even trade in neither side of expectancy', () => {
    const trades = [trade(10), trade(-10), trade(0)];
    const m = computeRiskMetrics(10_000, curve([10_000, 10_000]), trades);
    expect(m.expectancy).toBeCloseTo(0);
    expect(m.winRate).toBeCloseTo(1 / 3);
    expect(m.averageWin).toBeCloseTo(10);
    expect(m.averageLoss).toBeCloseTo(10);
  });
});

import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { keepRecent, recent, type Num, type Recent } from '../math.js';

/** A smoothed average: its first `period` values summed, then averaged and smoothed; and its values at the last bars, as many as it is drawn forward by. */
interface Line {
  value: number;
  past: Recent<Num>;
}

interface Lines {
  jaw: Line;
  teeth: Line;
  lips: Line;
}

interface Settings {
  jaw: number;
  teeth: number;
  lips: number;
  jawShift: number;
  teethShift: number;
  lipsShift: number;
}

const line = (): Line => ({ value: 0, past: recent() });

/** `state` moved on by the bar `i`'s price: what is drawn at that bar, the average as it was `shift` bars before; none before there is one. */
function next(state: Line, v: number, i: number, period: number, shift: number): Num {
  if (i < period) {
    state.value += v;
    if (i === period - 1) state.value /= period;
  } else {
    state.value = (state.value * (period - 1) + v) / period;
  }
  const now = i >= period - 1 ? state.value : undefined;
  return shift === 0 ? now : keepRecent(state.past, now, shift);
}

/**
 * Williams Alligator (Bill Williams) — three smoothed moving averages of the
 * median price ((high+low)/2), each shifted forward:
 *   jaw   = SMMA(13) shifted 8,  teeth = SMMA(8) shifted 5,  lips = SMMA(5) shifted 3.
 * When the lines intertwine the "alligator sleeps" (range); when they fan out
 * in order it "wakes and feeds" (trend). The forward shift means the lines stop
 * a few bars short of the latest bar, as intended.
 */
export class AlligatorIndicator extends RunningIndicator<Lines, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'alligator',
    name: 'Alligator',
    placement: 'overlay' as const,
    defaultConfig: { jaw: 13, teeth: 8, lips: 5, jawShift: 8, teethShift: 5, lipsShift: 3 },
    inputs: { jaw: { kind: 'int', min: 1 }, teeth: { kind: 'int', min: 1 }, lips: { kind: 'int', min: 1 }, jawShift: { kind: 'int', min: 0 }, teethShift: { kind: 'int', min: 0 }, lipsShift: { kind: 'int', min: 0 } },
    shortName: 'Alligator',
    plots: [
      { key: 'jaw', title: 'Jaw', color: 0 },
      { key: 'teeth', title: 'Teeth', color: 1 },
      { key: 'lips', title: 'Lips', color: 2 },
    ],
  };

  protected settings(config: IndicatorConfig): Settings {
    return {
      jaw: getIntParam(config, 'jaw', 13, 1),
      teeth: getIntParam(config, 'teeth', 8, 1),
      lips: getIntParam(config, 'lips', 5, 1),
      jawShift: getIntParam(config, 'jawShift', 8, 0),
      teethShift: getIntParam(config, 'teethShift', 5, 0),
      lipsShift: getIntParam(config, 'lipsShift', 3, 0),
    };
  }

  protected begin(): Lines {
    return { jaw: line(), teeth: line(), lips: line() };
  }

  protected step(state: Lines, data: DataSeries, i: number, settings: Settings): IndicatorValue | null {
    const median = (data[i].high + data[i].low) / 2;
    const jaw = next(state.jaw, median, i, settings.jaw, settings.jawShift);
    const teeth = next(state.teeth, median, i, settings.teeth, settings.teethShift);
    const lips = next(state.lips, median, i, settings.lips, settings.lipsShift);
    if (jaw === undefined && teeth === undefined && lips === undefined) return null;
    const val: IndicatorValue = {};
    if (jaw !== undefined) val.jaw = jaw;
    if (teeth !== undefined) val.teeth = teeth;
    if (lips !== undefined) val.lips = lips;
    return val;
  }
}

/** Wilder's smoothed moving average; undefined until the seed window fills. */

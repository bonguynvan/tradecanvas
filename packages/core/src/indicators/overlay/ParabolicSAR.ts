import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorOutput, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getNumberParam } from '../params.js';

/** The stop as it stands: which way it trails, how fast, the extreme it is drawn to, and where it is. */
interface Stop {
  up: boolean;
  af: number;
  ep: number;
  sar: number;
}

interface Settings {
  step: number;
  max: number;
}

/** The bars the first point is made of: the second says which way it starts. */
const FIRST_BARS = 2;

export class ParabolicSARIndicator extends RunningIndicator<Stop, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'psar',
    name: 'Parabolic SAR',
    placement: 'overlay' as const,
    defaultConfig: { step: 0.02, max: 0.2 },
    inputs: { step: { kind: 'number', min: 0.01, step: 0.01 }, max: { kind: 'number', min: 0.01, step: 0.01 } },
    shortName: 'SAR',
    plots: [{ key: 'value', title: 'SAR', color: 0, kind: 'dots', tone: { field: 'trend' }, downColor: 1 }],
  };

  protected settings(config: IndicatorConfig): Settings {
    return { step: getNumberParam(config, 'step', 0.02), max: getNumberParam(config, 'max', 0.2) };
  }

  protected begin(): Stop {
    return { up: false, af: 0, ep: 0, sar: 0 };
  }

  protected step(state: Stop, data: DataSeries, i: number, { step, max }: Settings): IndicatorValue | null {
    if (data.length < FIRST_BARS) return null;
    if (i === 0) {
      state.up = data[1].close > data[0].close;
      state.af = step;
      state.ep = state.up ? data[0].high : data[0].low;
      state.sar = state.up ? data[0].low : data[0].high;
      return { value: state.sar, trend: state.up ? 1 : -1 };
    }

    let sar = state.sar + state.af * (state.ep - state.sar);
    if (state.up) {
      sar = Math.min(sar, data[i - 1].low);
      if (i >= 2) sar = Math.min(sar, data[i - 2].low);

      if (data[i].low < sar) {
        state.up = false;
        sar = state.ep;
        state.ep = data[i].low;
        state.af = step;
      } else if (data[i].high > state.ep) {
        state.ep = data[i].high;
        state.af = Math.min(state.af + step, max);
      }
    } else {
      sar = Math.max(sar, data[i - 1].high);
      if (i >= 2) sar = Math.max(sar, data[i - 2].high);

      if (data[i].high > sar) {
        state.up = true;
        sar = state.ep;
        state.ep = data[i].high;
        state.af = step;
      } else if (data[i].low < state.ep) {
        state.ep = data[i].low;
        state.af = Math.min(state.af + step, max);
      }
    }
    state.sar = sar;
    return { value: sar, trend: state.up ? 1 : -1 };
  }

  update(data: DataSeries, config: IndicatorConfig, prev: IndicatorOutput, from: number): IndicatorOutput | null {
    // The first point reads the second bar: while that one changes, so does the first.
    return from < FIRST_BARS ? null : super.update(data, config, prev, from);
  }
}

import type { IndicatorDescriptor, DataSeries, IndicatorConfig, IndicatorValue } from '@tradecanvas/commons';
import { RunningIndicator } from '../RunningIndicator.js';
import { getIntParam } from '../params.js';
import { emaNext, keepRecent, meanOfRecent, recent, smoothing, type Num, type Recent, type Smoothing } from '../math.js';

/** Lambert's constant, as in the CCI: it brings most readings within 100 of zero. */
const SCALE = 0.015;
/** A distance from the average this small a part of the price is rounding: a market that does not move is at zero. */
const ROUNDING = 1e-10;

/** The average of the typical price, that of the distance from it, the wave's, and the last waves for the signal. */
interface Averages {
  price: Smoothing;
  distance: Smoothing;
  wave: Smoothing;
  waves: Recent<Num>;
}

interface Settings {
  channel: number;
  average: number;
  signal: number;
}

/**
 * WaveTrend: how far the typical price (H+L+C)/3 is from its `channel`-bar
 * EMA, in units of its average distance from it (a CCI of exponential
 * averages), smoothed by an `average`-bar EMA. The signal is the wave's
 * `signal`-bar SMA, the histogram their gap. Beyond ±60 is stretched, ±53 on
 * the way there; a cross of the two lines out there is what it is read for.
 */
export class WaveTrendIndicator extends RunningIndicator<Averages, Settings> {
  descriptor: IndicatorDescriptor = {
    id: 'wavetrend',
    name: 'WaveTrend',
    placement: 'panel',
    defaultConfig: { channel: 10, average: 21, signal: 4 },
    inputs: { channel: { kind: 'int', min: 2 }, average: { kind: 'int', min: 1 }, signal: { kind: 'int', min: 1 } },
    shortName: 'WT',
    plots: [
      { key: 'histogram', title: 'Histogram', color: 2, kind: 'histogram', tone: 'sign', downColor: 3 },
      { key: 'wave', title: 'Wave', color: 0 },
      { key: 'signal', title: 'Signal', color: 1 },
    ],
    levels: [60, 53, -53, -60],
    scale: { zero: true },
  };

  protected settings(config: IndicatorConfig): Settings {
    return { channel: getIntParam(config, 'channel', 10, 2), average: getIntParam(config, 'average', 21, 1), signal: getIntParam(config, 'signal', 4, 1) };
  }

  protected begin(): Averages {
    return { price: smoothing(), distance: smoothing(), wave: smoothing(), waves: recent() };
  }

  protected step(state: Averages, data: DataSeries, i: number, { channel, average, signal }: Settings): IndicatorValue | null {
    const { high, low, close } = data[i];
    const typical = (high + low + close) / 3;
    const mean = emaNext(state.price, typical, channel);
    if (mean === undefined) return null;
    const gap = typical - mean;
    const away = Math.abs(gap) <= Math.abs(typical) * ROUNDING ? 0 : gap;
    const distance = emaNext(state.distance, Math.abs(away), channel);
    if (distance === undefined) return null;
    const wave = emaNext(state.wave, away === 0 ? 0 : away / (SCALE * distance), average);
    if (wave === undefined) return null;
    keepRecent(state.waves, wave, signal);
    const line = meanOfRecent(state.waves, signal);
    return line === undefined ? { wave } : { wave, signal: line, histogram: wave - line };
  }
}

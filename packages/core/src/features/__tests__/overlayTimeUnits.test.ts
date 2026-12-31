import { describe, it, expect } from 'vitest';
import type { OHLCBar, SignalMarker, ViewportState } from '@tradecanvas/commons';
import { SignalMarkerManager } from '../SignalMarkerManager.js';
import { ChartMarkManager } from '../ChartMarkManager.js';
import { TradeZoneManager } from '../TradeZoneManager.js';
import { barIndexToX, timestampToBarIndex } from '../../viewport/ScaleMapping.js';

const START = 1767225600;
type Unit = 1 | 1000;
const bars = (unit: Unit): OHLCBar[] =>
  Array.from({ length: 60 }, (_, i) => ({ time: (START + i * 60) * unit, open: 100, high: 102, low: 98, close: 101, volume: 1 }));
const at = (bar: number, unit: Unit) => (START + bar * 60) * unit;

const viewport = {
  visibleRange: { from: 0, to: 59 }, priceRange: { min: 0, max: 200 }, barWidth: 8, barSpacing: 2, offset: 0,
  chartRect: { x: 0, y: 0, width: 600, height: 200 },
} as unknown as ViewportState;

const marker = (bar: number, unit: Unit): SignalMarker => ({ id: `m${bar}`, time: at(bar, unit), price: 100, direction: 'long', confidence: 1, source: 't' });

for (const [bar, given] of [[1, 1000], [1000, 1]] as const) {
  describe(`times in ${given === 1 ? 'seconds' : 'milliseconds'} on bars in ${bar === 1 ? 'seconds' : 'milliseconds'}`, () => {
    const data = bars(bar);

    it('land on their bar', () => {
      expect(timestampToBarIndex(at(40, given), data)).toBe(40);
      expect(timestampToBarIndex(at(0, given), data)).toBe(0);
      expect(timestampToBarIndex(at(59, given), data)).toBe(59);
      expect(timestampToBarIndex(at(65, given), data)).toBe(65);
      expect(timestampToBarIndex(at(-5, given), data)).toBe(-5);
    });

    it('put a signal marker on its bar, and show it when a replay gets there', () => {
      const markers = new SignalMarkerManager();
      markers.setDataGetter(() => data);
      markers.setMarkers([marker(20, given), marker(40, given)]);
      expect(markers.markerAt({ x: barIndexToX(40, viewport), y: 100 }, viewport)?.id).toBe('m40');
      markers.setRevealUntil(at(30, bar));
      expect(markers.shownMarkers().map((m) => m.id)).toEqual(['m20']);
      // What was given is given back.
      expect(markers.getMarkers()[0].time).toBe(at(20, given));
    });

    it('put marks on their bars, whichever unit each came in', () => {
      const marks = new ChartMarkManager();
      marks.setDataGetter(() => data);
      marks.setMarks([{ id: 'a', time: at(40, bar), title: 'A' }, { id: 'b', time: at(10, given), title: 'B' }, { id: 'c', time: at(25, bar), title: 'C' }]);
      expect(marks.badges(viewport).map((b) => [b.marks[0].id, b.x])).toEqual([
        ['b', barIndexToX(10, viewport)], ['c', barIndexToX(25, viewport)], ['a', barIndexToX(40, viewport)],
      ]);
      marks.setRevealUntil(at(20, bar));
      expect(marks.badges(viewport).map((b) => b.marks[0].id)).toEqual(['b']);
    });

    it('show a trade as far as a replay has come', () => {
      const zones = new TradeZoneManager();
      zones.setDataGetter(() => data);
      zones.setZones([
        { id: 'z1', direction: 'long', entryTime: at(10, given), entryPrice: 100, exitTime: at(40, given), exitPrice: 101 },
        { id: 'z2', direction: 'long', entryTime: at(35, given), entryPrice: 100 },
      ] as Parameters<TradeZoneManager['setZones']>[0]);
      zones.setRevealUntil(at(30, bar));
      expect(zones.shownZones().map((z) => [z.id, z.exitTime])).toEqual([['z1', undefined]]);
    });
  });
}

import type { MessageKey, Translator } from './i18n.js';

// A drawing's kind by name: read by the object tree and by what lists drawings outside it, the
// tree's code loading when it is first opened.

const DRAWING_TYPE_LABELS: Record<string, string> = {
  trendLine: 'Trend Line',
  ray: 'Ray',
  extendedLine: 'Extended Line',
  horizontalLine: 'Horizontal Line',
  horizontalRay: 'Horizontal Ray',
  crossLine: 'Cross Line',
  infoLine: 'Info Line',
  trendAngle: 'Trend Angle',
  circle: 'Circle',
  fibChannel: 'Fib Channel',
  fibSpeedResistanceFan: 'Fib Speed Resistance Fan',
  schiffPitchfork: 'Schiff Pitchfork',
  modifiedSchiffPitchfork: 'Modified Schiff Pitchfork',
  xabcdPattern: 'XABCD Pattern',
  abcdPattern: 'ABCD Pattern',
  headAndShoulders: 'Head and Shoulders',
  dateAndPriceRange: 'Date and Price Range',
  cyclicLines: 'Cyclic Lines',
  priceLabel: 'Price Label',
  verticalLine: 'Vertical Line',
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
  triangle: 'Triangle',
  arrow: 'Arrow',
  parallelChannel: 'Parallel Channel',
  regressionChannel: 'Regression Channel',
  disjointChannel: 'Disjoint Channel',
  flatTopBottom: 'Flat Top/Bottom',
  rotatedRectangle: 'Rotated Rectangle',
  pitchfork: 'Pitchfork',
  fibRetracement: 'Fib Retracement',
  fibExtension: 'Fib Extension',
  fibTimeZones: 'Fib Time Zones',
  gannBox: 'Gann Box',
  gannFan: 'Gann Fan',
  elliottWave: 'Elliott Wave',
  priceRange: 'Price Range',
  dateRange: 'Date Range',
  measure: 'Measure',
  text: 'Text',
  textAnnotation: 'Text',
  anchoredVWAP: 'Anchored VWAP',
  volumeProfileRange: 'Volume Profile',
  riskReward: 'Long/Short Position',
  signpost: 'Signpost',
  balloon: 'Balloon',
  anchoredText: 'Anchored Text',
  anchoredNote: 'Anchored Note',
};

/** Label for a drawing type in the widget's language, falling back to English, then the raw key. */
export function drawingTypeLabel(type: string, t?: Translator): string {
  const key = `tool.${type}` as MessageKey;
  const translated = t?.(key);
  return translated && translated !== key ? translated : DRAWING_TYPE_LABELS[type] ?? type;
}

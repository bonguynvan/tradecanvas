// Wrong: the volume column is left out of the bars.
import { Chart } from '@tradecanvas/chart';

type Row = [number, number, number, number, number, number];

export function mount(host: HTMLElement, rows: Row[]): Chart {
  const chart = new Chart(host, { chartType: 'candlestick' });
  chart.setData([...rows].reverse().map(([time, open, high, low, close]) => ({ time: time * 1000, open, high, low, close })));
  return chart;
}

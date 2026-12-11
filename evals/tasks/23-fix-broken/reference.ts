import { Chart } from '@tradecanvas/chart';

/** A day as our API sends it: newest day first. */
export interface DayRow {
  /** Day, month, year: '05/01/2026' is the 5th of January. */
  date: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export function mount(host: HTMLElement, rows: DayRow[]): Chart {
  const chart = new Chart(host, { theme: 'dark' });
  // Date.parse reads '05/01/2026' month first (and '13/01/2026' not at all): the date is day, month, year.
  const time = (date: string) => {
    const [day, month, year] = date.split('/').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  chart.setData(rows.map((r) => ({ time: time(r.date), open: r.o, high: r.h, low: r.l, close: r.c, volume: r.v })));
  chart.addIndicator('bb', { period: 20, stdDev: 2 });
  return chart;
}

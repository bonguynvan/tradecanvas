import { describe, it, expect } from 'vitest';
import { foldMarks, preferExchange, scoreSymbol, symbolQuery } from '../symbolMatch.js';

describe('symbolQuery', () => {
  it('holds what was typed in upper case for a ticker and without its marks for a name', () => {
    expect(symbolQuery('vcb')).toEqual({ upper: 'VCB', folded: 'VCB' });
    expect(symbolQuery('ngân đ')).toEqual({ upper: 'NGÂN Đ', folded: 'NGAN D' });
  });
});

describe('scoreSymbol', () => {
  it('ranks a ticker that starts with what was typed over a name that does', () => {
    const name = foldMarks('Vietcombank');
    expect(scoreSymbol('VCB', name, symbolQuery('vc'))).toBeGreaterThan(scoreSymbol('XYZ', foldMarks('VCB holdings'), symbolQuery('vc')));
  });

  it('finds a name typed without its marks, and nothing for no match', () => {
    expect(scoreSymbol('VCB', foldMarks('Ngân hàng Ngoại thương'), symbolQuery('ngoai'))).toBeGreaterThan(0);
    expect(scoreSymbol('VCB', foldMarks('Ngân hàng'), symbolQuery('milk'))).toBe(0);
    expect(scoreSymbol('VCB', '', symbolQuery('milk'))).toBe(0);
  });
});

describe('preferExchange', () => {
  const row = (symbol: string, exchange?: string) => ({ symbol, info: exchange ? { exchange } : undefined });

  const btc = { symbol: 'BTCUSDT', exchange: 'Binance' };
  const symbols = (rows: readonly { symbol: string }[]) => rows.map((r) => r.symbol);

  it('puts the chart exchange’s tickers quoted as the chart’s first, then the rest of its matches as they came', () => {
    const rows = [row('ETH', 'Hyperliquid'), row('ETHU', 'Binance'), row('BINANCE:ETHFIUSDT', 'Binance'), row('ETHUSDT', 'Binance'), row('WETHUSDT', 'Binance')];
    expect(symbols(preferExchange(rows, symbolQuery('eth'), btc))).toEqual(['ETHUSDT', 'ETHU', 'BINANCE:ETHFIUSDT', 'ETH', 'WETHUSDT']);
  });

  it('finds the chart’s own pair among short tickers that start alike', () => {
    const rows = [row('BTCU', 'Binance'), row('BTCARS', 'Binance'), row('BTCBRL', 'Binance'), row('BTCEUR', 'Binance'), row('BTCUSDT', 'Binance')];
    expect(symbols(preferExchange(rows, symbolQuery('btc'), { symbol: 'ETHUSDT', exchange: 'BINANCE' }))[0]).toBe('BTCUSDT');
  });

  it('reads the quote from the chart’s currency where it is told, and puts the ticker typed whole next', () => {
    const rows = [row('ETHEUR', 'Kraken'), row('ETHUSD', 'Kraken'), row('ETH', 'Kraken')];
    expect(symbols(preferExchange(rows, symbolQuery('eth'), { symbol: 'XBT/USD', exchange: 'Kraken', currency: 'USD' }))).toEqual(['ETHUSD', 'ETH', 'ETHEUR']);
  });

  it('reads the quote after the mark of a pair written with one', () => {
    const rows = [row('ETH/EUR', 'Kraken'), row('ETH/USD', 'Kraken')];
    expect(symbols(preferExchange(rows, symbolQuery('eth'), { symbol: 'XBT/USD', exchange: 'Kraken', currency: 'USD' }))[0]).toBe('ETH/USD');
    expect(symbols(preferExchange(rows, symbolQuery('eth'), { symbol: 'XBT-USD', exchange: 'Kraken' }))[0]).toBe('ETH/USD');
  });

  it('keeps the order with no exchange known or nothing typed', () => {
    const rows = [row('ETH', 'Hyperliquid'), row('ETHUSDT', 'Binance')];
    expect(preferExchange(rows, symbolQuery('eth'), undefined)).toEqual(rows);
    expect(preferExchange(rows, symbolQuery('eth'), { symbol: 'BTCUSDT' })).toEqual(rows);
    expect(preferExchange(rows, symbolQuery(''), btc)).toEqual(rows);
  });
});

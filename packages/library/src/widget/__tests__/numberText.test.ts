import { describe, it, expect, afterEach, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { currencyDecimals, fixedText, numberText } from '../numberText.js';

const LOCALES = ['en-US', 'de-DE', 'fa-IR', 'ko-KR', 'en-IN', undefined];
const VALUES = [0, -0, 1, -1, 0.5, 1234.5678, -98765.4321, 0.0000000712, 64200.5, 1e15, NaN, Infinity];
/** The fewest and the most decimals, as the widget asks for them. */
const DIGITS: [number | undefined, number][] = [[0, 0], [2, 2], [4, 4], [8, 8], [2, 6], [2, 2], [undefined, 6], [undefined, 11], [undefined, 0]];

const RealFormat = Intl.NumberFormat;

/** Counts the formatters made while it is in place. */
function countFormats(): { made: () => number } {
  let made = 0;
  class Counted extends RealFormat {
    constructor(locales?: string | string[], options?: Intl.NumberFormatOptions) {
      super(locales, options);
      made++;
    }
  }
  Intl.NumberFormat = Counted as unknown as typeof Intl.NumberFormat;
  return { made: () => made };
}

/** The module with nothing kept yet: what it keeps is the module's, so a test that counts starts from none. */
async function fresh(): Promise<typeof import('../numberText.js')> {
  vi.resetModules();
  return import('../numberText.js');
}

afterEach(() => {
  Intl.NumberFormat = RealFormat;
});

describe('numberText', () => {
  it('writes a number as toLocaleString does, letter for letter', () => {
    for (const locale of LOCALES) {
      for (const [min, max] of DIGITS) {
        const options = min === undefined ? { maximumFractionDigits: max } : { minimumFractionDigits: min, maximumFractionDigits: max };
        for (const value of VALUES) {
          expect(numberText(value, locale, max, min), `${value} in ${locale} at ${min}–${max}`).toBe(value.toLocaleString(locale, options));
        }
      }
    }
  });

  it('writes a number at its decimals, no fewer and no more', () => {
    expect(fixedText(1234.5, 'en-US', 2)).toBe('1,234.50');
    expect(fixedText(1234.5678, 'de-DE', 2)).toBe('1.234,57');
    expect(fixedText(49550, 'en-US', 0)).toBe('49,550');
  });

  it('makes one formatter for the numbers of one locale and decimals', async () => {
    const { numberText: write } = await fresh();
    const formats = countFormats();
    for (let i = 0; i < 500; i++) write(i * 1.5, 'pt-BR', 3, 1);
    expect(formats.made()).toBe(1);
  });

  it('keeps apart the locales, the decimals, and the fewest left out', () => {
    expect(numberText(1.5, 'sv-SE', 4, 4)).toBe((1.5).toLocaleString('sv-SE', { minimumFractionDigits: 4, maximumFractionDigits: 4 }));
    expect(numberText(1.5, 'sv-SE', 4)).toBe('1,5');
    expect(numberText(1.5, 'sv-SE', 4, 0)).toBe('1,5');
    expect(numberText(1.5, 'sv-SE', 4, 2)).toBe('1,50');
    expect(numberText(1.5, 'en-GB', 4, 2)).toBe('1.50');
  });

  it('is right past the formatters it keeps', () => {
    // More locales and decimals than it keeps: the first ones are made again, and write the same.
    const locales = ['en-US', 'de-DE', 'fr-FR', 'ja-JP', 'es-ES'];
    for (let round = 0; round < 2; round++) {
      for (const locale of locales) {
        for (let decimals = 0; decimals <= 20; decimals++) {
          expect(fixedText(1234.56789, locale, decimals)).toBe((1234.56789).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
        }
      }
    }
  });

  it('keeps no more formatters than its limit, however many are asked for', async () => {
    const { fixedText: write } = await fresh();
    const formats = countFormats();
    // 168 of them, of which it keeps 64 at most: it starts over at the 65th and at the 129th, so the last 40 are kept.
    const locales = ['en-US', 'de-DE', 'fr-FR', 'ja-JP', 'es-ES', 'it-IT', 'nl-NL', 'pl-PL'];
    const asked = locales.flatMap((locale) => Array.from({ length: 21 }, (_, decimals) => [locale, decimals] as const));
    for (const [locale, decimals] of asked) write(1, locale, decimals);
    expect(formats.made()).toBe(asked.length);
    for (const [locale, decimals] of asked.slice(-40)) write(1, locale, decimals);
    expect(formats.made()).toBe(asked.length);
    // One from before it started over is made again.
    for (const [locale, decimals] of asked.slice(0, 5)) write(1, locale, decimals);
    expect(formats.made()).toBe(asked.length + 5);
  });

  it('refuses the decimals toLocaleString refuses, each time', () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(() => numberText(1, 'en-US', 101)).toThrow(RangeError);
      expect(() => numberText(1, 'en-US', 2, 5)).toThrow(RangeError);
      expect(() => numberText(1, 'en-US', NaN)).toThrow(RangeError);
      expect(() => numberText(1, 'not a locale', 2)).toThrow(RangeError);
    }
  });
});

/** The lines where `source` calls `toLocaleString` with more than a locale, its comments left out. */
function callsWithOptions(source: string): number[] {
  // A comment may name the call it warns of. Blanked in place, so the lines keep their numbers.
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, (comment) => comment.replace(/[^\n]/g, ' '));
  const CALL = '.toLocaleString(';
  const lines: number[] = [];
  for (let at = code.indexOf(CALL); at >= 0; at = code.indexOf(CALL, at + 1)) {
    // To the call's own closing bracket: a comma not inside another bracket is a second argument.
    let depth = 0;
    let second = false;
    for (let i = at + CALL.length; i < code.length && depth >= 0 && !second; i++) {
      const char = code[i];
      if (char === '(' || char === '[' || char === '{') depth++;
      else if (char === ')' || char === ']' || char === '}') depth--;
      else if (char === ',' && depth === 0) second = code.slice(i + 1).trimStart()[0] !== ')';
    }
    if (second) lines.push(code.slice(0, at).split('\n').length);
  }
  return lines;
}

describe('the widget’s numbers', () => {
  it('are never written by toLocaleString with options, which makes a formatter for the one number', () => {
    // A tripwire for that one call, in the widget's own files: a row that ticks pays for it each time.
    // A formatter made by hand on a path that runs often is not seen here.
    const folder = join(dirname(fileURLToPath(import.meta.url)), '..');
    const files = (readdirSync(folder, { recursive: true }) as string[])
      .filter((name) => name.endsWith('.ts') && !name.includes('__tests__'));
    expect(files.length).toBeGreaterThan(50);
    const found = files.flatMap((name) => callsWithOptions(readFileSync(join(folder, name), 'utf8')).map((line) => `${name}:${line}`));
    expect(found).toEqual([]);
  });

  it('are found by that tripwire over lines and inside other calls', () => {
    expect(callsWithOptions('a.toLocaleString(locale, { maximumFractionDigits: 2 })')).toEqual([1]);
    expect(callsWithOptions('x;\nconst s = v.toLocaleString(\n  this.host.intlLocale(),\n  options,\n);')).toEqual([2]);
    expect(callsWithOptions('rate.toLocaleString(this.host.intlLocale())')).toEqual([]);
    expect(callsWithOptions('fill(t("k"), { rate: rate.toLocaleString(locale) }, more)')).toEqual([]);
    expect(callsWithOptions('/** `v.toLocaleString(locale, { a })` is slow */\n// v.toLocaleString(l, o)\nv.toLocaleString()')).toEqual([]);
  });
});

describe('currencyDecimals', () => {
  it('gives the decimals a currency is written in', () => {
    expect(currencyDecimals('VND')).toBe(0);
    expect(currencyDecimals('KRW')).toBe(0);
    expect(currencyDecimals('JPY')).toBe(0);
    expect(currencyDecimals('USD')).toBe(2);
    expect(currencyDecimals('vnd')).toBe(0);
  });

  it('gives none for no currency, or for a name that is not one', () => {
    expect(currencyDecimals(undefined)).toBeNull();
    expect(currencyDecimals('')).toBeNull();
    expect(currencyDecimals('USDT')).toBeNull();
    expect(currencyDecimals('not money')).toBeNull();
  });
});

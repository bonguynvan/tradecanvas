import { describe, expect, it } from 'vitest';
import { wrapWords } from '../wrapWords.js';

/** Every glyph one wide: the room is a count of glyphs. */
const widthOf = (text: string) => [...text].length;
const wrap = (text: string, room: number, most?: number) => wrapWords(text.split('\n'), room, widthOf, most);

describe('words broken into lines', () => {
  it('leaves a line that fits as it is written', () => {
    expect(wrap('aa bb', 5)).toEqual(['aa bb']);
    expect(wrap('', 5)).toEqual(['']);
    expect(wrap('  aa  bb  ', 10)).toEqual(['  aa  bb  ']);
  });

  it('breaks at a space, which is not written at either side of the break', () => {
    expect(wrap('aa bb cc', 5)).toEqual(['aa bb', 'cc']);
    expect(wrap('aa   bb', 3)).toEqual(['aa', 'bb']);
  });

  it('keeps the spaces a line starts with, and those between the words of one line', () => {
    expect(wrap('  aa bb', 4)).toEqual(['  aa', 'bb']);
    expect(wrap('a  b c', 4)).toEqual(['a  b', 'c']);
  });

  it('writes no line for the spaces a text ends with, and one for a line of spaces alone', () => {
    expect(wrap('aa bb   ', 5)).toEqual(['aa bb']);
    expect(wrap('aa\n      \nbb', 2)).toEqual(['aa', '      ', 'bb']);
  });

  it('breaks a word wider than the room at its glyphs, and goes on after it on its last line', () => {
    expect(wrap('abcdefg hi', 3)).toEqual(['abc', 'def', 'g', 'hi']);
    expect(wrap('abcdefg h', 3)).toEqual(['abc', 'def', 'g h']);
  });

  it('cuts no glyph of two units in half', () => {
    expect(wrap('😀😀😀', 2)).toEqual(['😀😀', '😀']);
  });

  it('writes a glyph a line where there is room for none', () => {
    expect(wrap('abc', 0)).toEqual(['a', 'b', 'c']);
    expect(wrap('abc', -5)).toEqual(['a', 'b', 'c']);
  });

  it('puts each word on a line of its own, whole, when the room is not a number', () => {
    expect(wrap('aa bbbb c', Number.NaN)).toEqual(['aa', 'bbbb', 'c']);
  });

  it('loses no glyph but the spaces it breaks at', () => {
    const text = 'The quick  brown fox jumps over   the lazy dog, supercalifragilistic and on';
    for (const room of [1, 2, 3, 5, 8, 13, 21, 80]) {
      const lines = wrap(text, room);
      expect(lines.join('').replaceAll(' ', ''), `room ${room}`).toBe(text.replaceAll(' ', ''));
      for (const line of lines) expect(widthOf(line) <= Math.max(room, 1), `room ${room}: ${line}`).toBe(true);
    }
  });

  it('stops at the most lines asked, measuring no word after them', () => {
    let measured = 0;
    const counted = (text: string) => { measured++; return widthOf(text); };
    const long = 'x'.repeat(4096);
    expect(wrapWords([long], 0, counted, 100)).toHaveLength(100);
    // A glyph or two measured for each line kept, not the four thousand of the word.
    expect(measured).toBeLessThan(400);
    expect(wrapWords(['a b c d', 'e f', 'g'], 1, widthOf, 5)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(wrapWords(['a', 'b', 'c'], 5, widthOf, 2)).toEqual(['a', 'b']);
  });
});

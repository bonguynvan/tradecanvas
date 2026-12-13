/** Text split where it may wrap: at its spaces, each kept with the word after it. */
const WORDS = / *[^ ]+| +$/g;

/**
 * A word broken at its glyphs into pieces no wider than the room, one glyph
 * at the least in each, and `most` pieces at the most: what is left of the
 * word after them is not gone through.
 */
function brokenWord(word: string, room: number, widthOf: (text: string) => number, most: number): string[] {
  const pieces: string[] = [];
  let piece = '';
  // By code point: a glyph of two units is not cut in half.
  for (const glyph of word) {
    if (piece !== '' && widthOf(piece + glyph) > room) {
      pieces.push(piece);
      if (pieces.length >= most) return pieces;
      piece = glyph;
    } else {
      piece += glyph;
    }
  }
  return piece === '' ? pieces : [...pieces, piece];
}

/** One line broken into lines no wider than the room, `most` of them at the most. */
function wrapLine(line: string, room: number, widthOf: (text: string) => number, most: number): string[] {
  // Spaces alone have nothing to break between: the line stays, empty to the eye.
  if (line.trim() === '' || widthOf(line) <= room) return [line];
  const out: string[] = [];
  let current = '';
  for (const spaced of line.match(WORDS) ?? []) {
    if (out.length >= most) return out;
    if (current !== '' && widthOf(current + spaced) <= room) {
      current += spaced;
      continue;
    }
    if (current !== '') out.push(current);
    // A line starts on its word: the space it was broken at is not written.
    const word = current === '' ? spaced : spaced.trimStart();
    if (widthOf(word) <= room) {
      current = word;
      continue;
    }
    const pieces = brokenWord(word, room, widthOf, most - out.length);
    out.push(...pieces.slice(0, -1));
    current = pieces[pieces.length - 1] ?? '';
  }
  return (current === '' ? out : [...out, current]).slice(0, most);
}

/**
 * Lines broken into lines no wider than the room: at their spaces, and a
 * word wider than the room at its glyphs. Each line of the text still starts
 * a line, and an empty one stays. With `most`, the lines after that many are
 * left out and their words are not measured: a text of thousands of glyphs
 * in a room for none is not thousands of lines.
 */
export function wrapWords(lines: readonly string[], room: number, widthOf: (text: string) => number, most = Number.POSITIVE_INFINITY): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (out.length >= most) break;
    out.push(...wrapLine(line, room, widthOf, most - out.length));
  }
  return out;
}

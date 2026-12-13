import { describe, expect, it } from 'vitest';
import { readerMovedPage, sectionId } from './motion';

describe('the section an address names', () => {
  it('is the id after the hash', () => {
    expect(sectionId('#lab-title')).toBe('lab-title');
  });

  it('is read as the browser reads it, escapes undone', () => {
    expect(sectionId('#b%E1%BA%A3ng')).toBe('bảng');
  });

  it('is none for an address without one, and for an escape that cannot be read', () => {
    expect(sectionId('')).toBeNull();
    expect(sectionId('#')).toBeNull();
    expect(sectionId('#%E0%A4%A')).toBeNull();
  });
});

describe('whose move of the page it was', () => {
  const WINDOW = 800;
  // Where the follower left the page, and where its section then was in the document.
  const left = { scroll: 4000, offset: 4080 };

  it('is the page\'s own when the section moved with it', () => {
    // What is above grew by 300 and the browser kept the reader's place.
    expect(readerMovedPage(left, { scroll: 4300, offset: 4380 }, WINDOW)).toBe(false);
  });

  it('is the page\'s own when the section moved and the page stayed', () => {
    expect(readerMovedPage(left, { scroll: 4000, offset: 3926 }, WINDOW)).toBe(false);
  });

  it('is the reader\'s when the page went far from its section', () => {
    // A drag of the scrollbar, which no pointer event tells of.
    expect(readerMovedPage(left, { scroll: 2600, offset: 4080 }, WINDOW)).toBe(true);
    expect(readerMovedPage(left, { scroll: 5400, offset: 4110 }, WINDOW)).toBe(true);
  });

  it('is nobody\'s before the follower has placed the page', () => {
    expect(readerMovedPage(null, { scroll: 0, offset: 4080 }, WINDOW)).toBe(false);
  });
});

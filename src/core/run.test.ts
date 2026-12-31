import { describe, expect, it } from 'vitest';

import { otherAnswers, shuffle } from './run';

describe('shuffle', () => {
  it('keeps every item once and leaves the original alone', () => {
    const items = Array.from({ length: 50 }, (_, i) => i);
    const out = shuffle(items);
    expect(out).not.toEqual(items);
    expect([...out].sort((a, b) => a - b)).toEqual(items);
    expect(items[0]).toBe(0);
  });

  it('can put any item anywhere', () => {
    const firsts = new Set(Array.from({ length: 200 }, () => shuffle([1, 2, 3])[0]));
    expect(firsts.size).toBe(3);
  });
});

describe('otherAnswers', () => {
  it('finds the answers of other cards with the same prompt', () => {
    const cards = [
      { front: 'ciao', back: 'hallo' },
      { front: 'Ciao', back: 'tschüss' },
      { front: 'cane', back: 'Hund' },
    ];
    expect(otherAnswers(cards)).toEqual([['tschüss'], ['hallo'], []]);
  });

  it('ignores tips, and the same card in two topics', () => {
    const cards = [
      { front: 'andare', back: 'gehen' },
      { front: 'andare (con un mezzo)', back: 'fahren' },
      { front: 'il pesce', back: 'der Fisch' },
      { front: 'il pesce', back: 'der Fisch' },
    ];
    expect(otherAnswers(cards)).toEqual([['fahren'], ['gehen'], [], []]);
  });
});

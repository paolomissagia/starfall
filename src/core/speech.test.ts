import { describe, expect, it } from 'vitest';

import { speakable, speaksAt, spokenWords, type SpeechMoment } from './speech';

const moments: SpeechMoment[] = ['appear', 'correct', 'wrong', 'impact', 'peek'];

describe('speech', () => {
  it('says the learned language in both directions of a mixed game', () => {
    const cards = [
      { front: 'ciao (quando arrivi)', back: 'Hallo' },
      { front: 'grazie', back: 'Danke' },
    ];
    const items = [
      { cardIndex: 1, side: 'back', fresh: true },
      { cardIndex: 0, side: 'front', fresh: true },
    ] as const;
    expect(spokenWords(cards, items, { language: 'de', side: 'back' })).toEqual(['Danke', 'Hallo']);
  });

  it('says a word only once the answer has been typed or shown', () => {
    expect(moments.filter(speaksAt)).toEqual(['correct', 'impact', 'peek']);
  });

  it('leaves out text in parentheses', () => {
    expect(speakable('Bank (Geld (viel)) hier')).toBe('Bank hier');
    expect(speakable('(nur Kontext)')).toBe('');
  });
});

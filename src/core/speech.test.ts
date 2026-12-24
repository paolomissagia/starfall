import { describe, expect, it } from 'vitest';

import { LIBRARY } from './library';
import { deckSpeech, SPEECH_LANGUAGES, speakable, speaksAt, spokenWords, type SpeechMoment } from './speech';

const settings = {};
const moments: SpeechMoment[] = ['appear', 'correct', 'wrong', 'impact', 'peek'];

describe('speech', () => {
  it('knows the language and side of built-in decks', () => {
    expect(deckSpeech({ source: 'de-a1-it/01', settings })).toEqual({ language: 'de', side: 'back' });
    expect(deckSpeech({ source: 'de-a1-it/all', settings })).toEqual({ language: 'de', side: 'back' });
    expect(deckSpeech({ source: 'samples-en/it', settings })).toEqual({ language: 'it', side: 'front' });
    for (const { id, name } of LIBRARY) expect(SPEECH_LANGUAGES[id]).toBe(name);
  });

  it("uses the player's choice for imported decks", () => {
    expect(deckSpeech({ settings })).toBeUndefined();
    const speech = { language: 'ja', side: 'front' } as const;
    expect(deckSpeech({ settings: { speech } })).toEqual(speech);
  });

  it('says the learned language in both directions of a mixed game', () => {
    const cards = [
      { front: 'ciao (quando arrivi)', back: 'Hallo' },
      { front: 'grazie', back: 'Danke' },
    ];
    const items = [
      { cardIndex: 1, side: 'back', fresh: true },
      { cardIndex: 0, side: 'front', fresh: true },
    ] as const;
    expect(spokenWords(cards, items, { language: 'de', side: 'back' })).toEqual([
      { text: 'Danke', isAnswer: true },
      { text: 'Hallo', isAnswer: false },
    ]);
  });

  it('never says an answer the player still has to type', () => {
    expect(moments.filter((m) => speaksAt(m, true))).toEqual(['correct', 'impact', 'peek']);
    expect(moments.filter((m) => speaksAt(m, false))).toEqual(['appear', 'impact']);
  });

  it('leaves out text in parentheses', () => {
    expect(speakable('Bank (Geld (viel)) hier')).toBe('Bank hier');
    expect(speakable('(nur Kontext)')).toBe('');
  });
});

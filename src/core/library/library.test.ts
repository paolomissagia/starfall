import { describe, expect, it } from 'vitest';

import { isCorrect } from '../answer';
import { findTopic, levelLabel, LIBRARY } from '.';

const levels = LIBRARY.flatMap((l) => l.levels);
const topics = levels.flatMap((c) => c.topics);
const cards = topics.flatMap((t) => t.cards);

describe('built-in decks', () => {
  it('have well-formed cards', () => {
    for (const card of cards) {
      expect(card.id).toMatch(/^[a-z0-9-]+\/[a-z0-9]+\/\d+$/);
      for (const text of [card.front, card.back]) {
        expect(text).toBeTruthy();
        expect(text).toBe(text.normalize('NFC').replace(/\s+/g, ' ').trim());
        expect(text).not.toMatch(/[|,.]/);
        expect(isCorrect(text, text)).toBe(true);
      }
    }
  });

  it('have unique ids', () => {
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
  });

  it('never show the same prompt for two cards of a topic', () => {
    for (const t of topics) expect(new Set(t.cards.map((c) => c.front)).size).toBe(t.cards.length);
  });

  it('put every sample under its language', () => {
    expect(LIBRARY.map((l) => [l.id, l.levels.flatMap((c) => c.topics).length])).toEqual([
      ['de', 14],
      ['es', 1],
      ['it', 1],
      ['fr', 1],
    ]);
  });

  it('name the level of an added deck', () => {
    expect(levelLabel('de-a1-it/01')).toBe('German A1');
    expect(levelLabel('samples-en/es')).toBeUndefined();
    expect(levelLabel(undefined)).toBeUndefined();
  });

  it('offer a level with several topics as one deck too', () => {
    const full = findTopic('de-a1-it/all')!;
    expect(full.name).toBe('German A1');
    expect(full.cards).toHaveLength(532);
    expect(new Set(full.cards.map((c) => c.id)).size).toBe(532);
    expect(findTopic('de-a1-it/01')?.cards).toHaveLength(36);
    expect(findTopic('samples-en/all')).toBeUndefined();
    expect(topics.some((t) => t.id.endsWith('/all'))).toBe(false);
  });

  // Saved decks refer to these ids.
  it('keep the ids that were published', () => {
    const german = levels.find((c) => c.id === 'de-a1-it')!;
    expect(german.topics.map((t) => t.cards.length)).toEqual([36, 34, 35, 41, 37, 58, 33, 35, 39, 37, 32, 37, 40, 38]);
    const card = (id: string) => cards.find((c) => c.id === id);
    expect(card('de-a1-it/01/1')?.back).toBe('Guten Tag');
    expect(card('de-a1-it/03/19')?.back).toBe('der Ehemann');
    expect(card('samples-en/es/1')?.front).toBe('hola');
    expect(card('samples-en/fr/1')?.front).toBe('bonjour');
    expect(card('de-a1-it/13/40')?.back).toBe('niemand');
  });
});

// @ts-expect-error The app is typed without Node, which only this test uses.
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

import { isCorrect } from '../answer';
import { DECKS, LANGUAGES, LEVELS } from '.';

describe('decks', () => {
  it('are valid and built from decks/', () => {
    // Fails with the script's list of problems.
    execFileSync('node', ['scripts/decks.mjs', '--check'], { stdio: 'pipe' });
  });

  it('have a recording of every word, in the languages with a voice of their own', () => {
    execFileSync('node', ['scripts/audio.mjs', '--check'], { stdio: 'pipe' });
  });

  it('have unique ids and answers that can be typed', () => {
    expect(new Set(DECKS.map((d) => d.id)).size).toBe(DECKS.length);
    const cards = DECKS.filter((d) => !d.whole).flatMap((d) => d.cards);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    for (const { front, back } of cards) for (const text of [front, back]) expect(isCorrect(text, text)).toBe(true);
  });

  it('are grouped by language, each level once', () => {
    expect(LANGUAGES.flatMap((l) => l.levels)).toHaveLength(LEVELS.length);
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(LANGUAGES.length);
    expect(LANGUAGES[0]).toMatchObject({ code: 'de', name: 'German', levels: [{ id: 'de-a1-it', shortName: 'A1' }] });
  });

  it('come with a deck of the whole level when it has several', () => {
    const german = LEVELS.find((l) => l.id === 'de-a1-it')!;
    expect(german.main).toMatchObject({ id: 'de-a1-it/all', name: 'German A1', whole: true });
    expect(german.main.cards).toEqual(german.topics.flatMap((t) => t.cards));
    expect(german.topics[0]).toMatchObject({ levelName: 'German A1', speech: { language: 'de', side: 'back' } });
    expect(german).toMatchObject({ audience: 'For Italian speakers', main: { sides: { front: 'Italian', back: 'German' } } });

    const spanish = LEVELS.find((l) => l.id === 'es-basics-en')!;
    expect(spanish.topics).toEqual([]);
    expect(spanish.main).toMatchObject({ id: 'es-basics-en/basics', whole: false, speech: { language: 'es', side: 'front' } });
    expect(spanish.main.sides).toEqual({ front: 'Spanish', back: 'English' });
  });
});

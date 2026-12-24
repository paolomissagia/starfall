import type { Side } from '../schedule';
import type { Collection, Topic } from './collection';
import { GERMAN_A1_IT } from './german-a1-it';
import { SAMPLES_EN } from './samples-en';

export type { Collection, Topic } from './collection';

export interface Language {
  id: string;
  name: string;
  /** From easiest to hardest. */
  levels: Collection[];
}

/** The samples hold one topic per language. */
const sample = (key: string): Collection => ({
  ...SAMPLES_EN,
  topics: SAMPLES_EN.topics.filter((t) => t.id === `${SAMPLES_EN.id}/${key}`),
});

/** The decks that come with the app. */
export const LIBRARY: Language[] = [
  { id: 'de', name: 'German', levels: [GERMAN_A1_IT] },
  { id: 'es', name: 'Spanish', levels: [sample('es')] },
  { id: 'it', name: 'Italian', levels: [sample('it')] },
  { id: 'fr', name: 'French', levels: [sample('fr')] },
];

export function findLanguage(id: string): Language | undefined {
  return LIBRARY.find((l) => l.id === id);
}

/**
 * All of a level's topics as one deck, for levels with more than one. The
 * cards keep their ids. Its own id, for example `de-a1-it/all`, is permanent.
 */
export function fullLevel(language: Language, level: Collection): Topic | undefined {
  if (level.topics.length < 2) return undefined;
  return {
    id: `${level.id}/all`,
    name: `${language.name} ${level.name}`,
    cards: level.topics.flatMap((t) => t.cards),
    parts: level.topics,
  };
}

/** Finds a topic, or a level's full deck, by id. */
export function findTopic(id: string): Topic | undefined {
  for (const language of LIBRARY) {
    for (const level of language.levels) {
      const found = [fullLevel(language, level), ...level.topics].find((t) => t?.id === id);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * "German A1" for a deck added from there, since levels can have decks with the
 * same name. Nothing for imported decks and for levels with a single deck.
 */
export function levelLabel(source: string | undefined): string | undefined {
  for (const { name, levels } of LIBRARY) {
    const level = levels.find((l) => l.topics.length > 1 && l.topics.some((t) => t.id === source));
    if (level) return `${name} ${level.name}`;
  }
  return undefined;
}

/** The language a built-in deck teaches, and the side of its cards that is in it. */
export function findSpeech(source: string | undefined): { language: string; side: Side } | undefined {
  if (!source) return undefined;
  for (const language of LIBRARY) {
    for (const level of language.levels) {
      if ([fullLevel(language, level), ...level.topics].some((t) => t?.id === source)) {
        return { language: language.id, side: level.learning };
      }
    }
  }
  return undefined;
}

export function cardCount(collections: Collection[]): number {
  return collections.reduce((n, c) => n + c.topics.reduce((m, t) => m + t.cards.length, 0), 0);
}

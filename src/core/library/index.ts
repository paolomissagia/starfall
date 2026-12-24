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

export function findTopic(id: string): Topic | undefined {
  return LIBRARY.flatMap((l) => l.levels.flatMap((c) => c.topics)).find((t) => t.id === id);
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

export function cardCount(collections: Collection[]): number {
  return collections.reduce((n, c) => n + c.topics.reduce((m, t) => m + t.cards.length, 0), 0);
}

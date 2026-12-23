import type { Card } from '../core/parser';

export type AnswerWith = 'back' | 'front' | 'mixed';

export interface DeckSettings {
  answerWith: AnswerWith;
  lenient: boolean;
  /** Most new cards to introduce per study day (0 for none). */
  newPerDay: number;
  /** Most cards to show per study day. Like in Anki, new cards count too, so a backlog holds them back. */
  reviewsPerDay: number;
}

export interface Deck {
  id: string;
  name: string;
  cards: Card[];
  createdAt: number;
  settings: DeckSettings;
}

export const LIMITS = { newPerDay: { min: 0, max: 9999 }, reviewsPerDay: { min: 1, max: 9999 } } as const;

export function defaultSettings(): DeckSettings {
  return { answerWith: 'back', lenient: true, newPerDay: 10, reviewsPerDay: 200 };
}

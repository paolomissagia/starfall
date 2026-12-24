import type { Card } from '../core/parser';

export type AnswerWith = 'back' | 'front' | 'mixed';

export interface DeckSettings {
  answerWith: AnswerWith;
}

/** Daily limits shared by all decks. */
export interface DailyLimits {
  /** Most new cards to introduce per study day (0 for none). */
  newPerDay: number;
  /** Most cards to show per study day. Like in Anki, new cards count too, so a backlog holds them back. */
  reviewsPerDay: number;
}

/** Settings that apply to every deck. */
export interface AppSettings extends DailyLimits {
  /** Accept answers whatever their capitals. */
  ignoreCase: boolean;
}

export interface Deck {
  id: string;
  /** The built-in topic this deck was added from. Imported decks have none. */
  source?: string;
  name: string;
  cards: Card[];
  createdAt: number;
  settings: DeckSettings;
}

export const LIMIT_RANGES = { newPerDay: { min: 0, max: 9999 }, reviewsPerDay: { min: 1, max: 9999 } } as const;

export const DEFAULT_APP_SETTINGS: AppSettings = { newPerDay: 10, reviewsPerDay: 200, ignoreCase: false };

export function defaultSettings(): DeckSettings {
  return { answerWith: 'back' };
}

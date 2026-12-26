import type { LibraryDeck } from '../core/library';

export type AnswerWith = 'back' | 'front' | 'mixed';

/** Daily limits. Each level has its own, shared by its decks. */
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
  /** Say words aloud during a game. */
  sound: boolean;
  /** Notify once a day when there are cards to play. Not on the web. */
  reminder: boolean;
  /** When to notify, in minutes after midnight, local time. */
  reminderTime: number;
}

/** One of the app's decks, with the player's progress on its cards. */
export interface Deck extends LibraryDeck {
  /** The player's choice of what falls and what to type. */
  answerWith: AnswerWith;
}

export const LIMIT_RANGES = { newPerDay: { min: 0, max: 9999 }, reviewsPerDay: { min: 1, max: 9999 } } as const;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  newPerDay: 20,
  reviewsPerDay: 200,
  ignoreCase: false,
  sound: true,
  reminder: false,
  reminderTime: 9 * 60,
};

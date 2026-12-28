import type { Difficulty } from '../game/engine';

/** Settings that apply to every deck. */
export interface AppSettings {
  /** Say words aloud during a game. */
  sound: boolean;
  difficulty: Difficulty;
}

export const DEFAULT_APP_SETTINGS: AppSettings = { sound: true, difficulty: 'medium' };

/** The best run of a deck at one difficulty. */
export interface Best {
  score: number;
  /** Whether any run has finished the deck, not only the one with the best score. */
  cleared: boolean;
}

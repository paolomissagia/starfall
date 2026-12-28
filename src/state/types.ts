/** Settings that apply to every deck. */
export interface AppSettings {
  /** Say words aloud during a game. */
  sound: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = { sound: true };

/** The best run of a deck. */
export interface Best {
  score: number;
  /** Whether any run has finished the deck, not only the one with the best score. */
  cleared: boolean;
}

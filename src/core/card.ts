import type { Schedule, Side } from './schedule';

/** Review schedules, by the side the player types. A side is missing until first reviewed. */
export type Progress = Partial<Record<Side, Schedule>>;

export interface Card {
  front: string;
  back: string;
  /** Missing until first reviewed. */
  srs?: Progress;
}

/** A card of one of the app's decks. */
export interface DeckCard extends Card {
  /** Permanent: progress is saved under it. For example `de-a1-it/animali/7`. */
  id: string;
}

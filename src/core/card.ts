/** The player sees the front and types the back. */
export interface Card {
  front: string;
  back: string;
}

export interface DeckCard extends Card {
  /** Unique across all decks. For example `de-a1-it/animali/7`. */
  id: string;
  /** The name of its sound file, for cards of an imported deck. */
  sound?: string;
}

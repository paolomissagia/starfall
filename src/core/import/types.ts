/** One side of a card as it is in the file, as plain text. */
export interface RawSide {
  text: string;
  /** The name of a sound file that was in it. */
  sound?: string;
}

export interface RawCard {
  /** The names of its deck and the decks that one is in, the outermost first. */
  path: string[];
  front: RawSide;
  back: RawSide;
  /** A sound that is in neither side but in another field of the note. */
  sound?: string;
}

/** A file that was read, before the player decides anything. */
export interface DeckFile {
  name: string;
  /** Says which deck it is, so that importing it again replaces it. Missing if that can't be told. */
  key?: string;
  cards: RawCard[];
  /** Notes that can't be played, such as those with pictures only. */
  skipped: number;
  /** Unpacks a sound file. */
  readSound(name: string): Uint8Array | undefined;
}

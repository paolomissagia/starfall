import type { DeckCard } from '../card';
import type { Side } from '../schedule';
import type { Speech } from '../speech';
import data from './decks.json';

/**
 * The decks that come with the app. They're edited in decks/, and
 * scripts/decks.mjs builds decks.json from there.
 */

/** Permanent, for example `de-a1-it/animali`. Also the last two parts of its screens' paths. */
type DeckId = `${string}/${string}`;

export interface LibraryDeck {
  id: DeckId;
  name: string;
  cards: DeckCard[];
  /** It's the deck with every card of its level. The cards are the same ones as in the level's other decks. */
  whole: boolean;
  /** "German A1", for decks of a level with several, as other levels can have decks with the same name. */
  levelName?: string;
  /** The language being learned, for example `German`. */
  language: string;
  /** The language on each side of the cards. */
  sides: Record<Side, string>;
  /** What to say aloud: the side in the language being learned. */
  speech: Speech;
}

/** One level of a language, for speakers of another. */
export interface Level {
  /** Permanent, for example `de-a1-it`. The start of its decks' ids. */
  id: string;
  /** For example `German A1`. */
  name: string;
  /** For example `For Italian speakers`. */
  audience: string;
  /** Every card of the level: a deck with all of them or, when there's only one deck, that one. */
  main: LibraryDeck;
  /** The level's decks by topic. Empty when `main` is the only one. */
  topics: LibraryDeck[];
}

/** In the order the home screen shows them. */
export const LEVELS: Level[] = data.map(({ id, language, code, name, speakers, learning, decks }) => {
  const levelName = `${language} ${name}`;
  const single = decks.length === 1;
  const audience = `For ${speakers} speakers`;
  const sides = learning === 'front' ? { front: language, back: speakers } : { front: speakers, back: language };
  const shared = { language, sides, speech: { language: code, side: learning as Side } };
  const topics = decks.map((deck): LibraryDeck => {
    const deckId: DeckId = `${id}/${deck.id}`;
    const cards = (deck.cards as [number, string, string][]).map(([n, front, back]) => ({ id: `${deckId}/${n}`, front, back }));
    return { ...shared, id: deckId, name: deck.name, cards, whole: false, ...(!single && { levelName }) };
  });
  if (single) return { id, name: levelName, audience, main: topics[0], topics: [] };
  const cards = topics.flatMap((t) => t.cards);
  return { id, name: levelName, audience, main: { ...shared, id: `${id}/all`, name: levelName, cards, whole: true }, topics };
});

export const DECKS: LibraryDeck[] = LEVELS.flatMap((l) => [l.main, ...l.topics]);

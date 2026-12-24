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
  /** For example `A1`, for where the language is clear. */
  shortName: string;
  /** The language being learned, for example `German`. */
  language: string;
  /** For example `For Italian speakers`. */
  audience: string;
  /** Every card of the level: a deck with all of them or, when there's only one deck, that one. */
  main: LibraryDeck;
  /** The level's decks by topic. Empty when `main` is the only one. */
  topics: LibraryDeck[];
}

/** A language to learn, with its levels. */
export interface Language {
  /** For example `de`. Also the last part of its screen's path. */
  code: string;
  name: string;
  levels: Level[];
}

/** In the order the app shows them. */
export const LEVELS: Level[] = data.map(({ id, language, code, name, speakers, learning, decks }) => {
  const levelName = `${language} ${name}`;
  const single = decks.length === 1;
  const about = { id, name: levelName, shortName: name, language, audience: `For ${speakers} speakers` };
  const sides = learning === 'front' ? { front: language, back: speakers } : { front: speakers, back: language };
  const shared = { language, sides, speech: { language: code, side: learning as Side } };
  const topics = decks.map((deck): LibraryDeck => {
    const deckId: DeckId = `${id}/${deck.id}`;
    const cards = (deck.cards as [number, string, string][]).map(([n, front, back]) => ({ id: `${deckId}/${n}`, front, back }));
    return { ...shared, id: deckId, name: deck.name, cards, whole: false, ...(!single && { levelName }) };
  });
  if (single) return { ...about, main: topics[0], topics: [] };
  const cards = topics.flatMap((t) => t.cards);
  return { ...about, main: { ...shared, id: `${id}/all`, name: levelName, cards, whole: true }, topics };
});

/** In the order their first levels come in. */
export const LANGUAGES: Language[] = [...new Set(LEVELS.map((l) => l.language))].map((name) => {
  const levels = LEVELS.filter((l) => l.language === name);
  return { code: levels[0].main.speech.language, name, levels };
});

export const DECKS: LibraryDeck[] = LEVELS.flatMap((l) => [l.main, ...l.topics]);

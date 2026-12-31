import { ankiFileName } from '../anki';
import type { DeckCard } from '../card';
import type { ImportedDeck } from '../import';
import changes from './changes.json';
import data from './decks.json';

/**
 * The decks that come with the app, and what imported ones are turned into. They're edited in decks/, and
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
  /** The language being learned, which is on the back of the cards, and the one on the front. Unknown for imported decks. */
  languages?: { learned: string; known: string };
  /** Two-letter code of the language being learned, which finds the recordings that come with the app. */
  code?: string;
  /** Where the sounds of an imported deck are. */
  folder?: string;
}

/** One level of a language, for speakers of another. */
export interface Level {
  /** Permanent, for example `de-a1-it`. The start of its decks' ids. */
  id: string;
  /** For example `German A1`. */
  name: string;
  /** For example `A1`, for where the language is clear. */
  shortName: string;
  /** The language being learned, for example `German`. Unknown for imported decks. */
  language?: string;
  /** For example `For Italian speakers`. */
  audience?: string;
  /** The name of its Anki package on the website. Imported decks have none. */
  ankiFile?: string;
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
  const about = { id, name: levelName, shortName: name, language, audience: `For ${speakers} speakers`, ankiFile: ankiFileName({ language, name, speakers }) };
  const shared = { languages: { learned: language, known: speakers }, code };
  const topics = decks.map((deck): LibraryDeck => {
    const deckId: DeckId = `${id}/${deck.id}`;
    const cards = (deck.cards as [number, string, string][]).map(([n, front, back]) => {
      const [known, learned] = learning === 'front' ? [back, front] : [front, back];
      return { id: `${deckId}/${n}`, front: known, back: learned };
    });
    return { ...shared, id: deckId, name: deck.name, cards, whole: false, ...(!single && { levelName }) };
  });
  if (single) return { ...about, main: topics[0], topics: [] };
  const cards = topics.flatMap((t) => t.cards);
  return { ...about, main: { ...shared, id: `${id}/all`, name: levelName, cards, whole: true }, topics };
});

/** What changed in a level in one version. Words are in the language being learned. */
interface LevelChange {
  level: string;
  added: string[];
  /** By the deck they're in now. `tag` finds that deck's words in Anki. */
  moved: { deck: string; tag: string; words: string[] }[];
  changed: string[];
  removed: string[];
}

/** The versions that changed a deck, newest first. scripts/changes.mjs writes them. */
export const CHANGES: { version: string; levels: LevelChange[] }[] = changes;

/** In the order their first levels come in. */
export const LANGUAGES: Language[] = [...new Set(LEVELS.map((l) => l.language!))].map((name) => {
  const levels = LEVELS.filter((l) => l.language === name);
  return { code: levels[0].main.code!, name, levels };
});

export function decksOf(levels: readonly Level[]): LibraryDeck[] {
  return levels.flatMap((l) => [l.main, ...l.topics]);
}

export const DECKS = decksOf(LEVELS);

/** An imported deck as a level. Its subdecks are the topics. */
export function importedLevel({ id, name, topics }: ImportedDeck, folder: string): Level {
  const single = topics.length === 1;
  const decks = topics.map((topic, i): LibraryDeck => {
    const deckId: DeckId = single ? `${id}/all` : `${id}/${i + 1}`;
    const cards = topic.cards.map((card, n) => ({ id: `${deckId}/${n + 1}`, ...card }));
    return { id: deckId, name: topic.name, cards, whole: false, folder, ...(!single && { levelName: name }) };
  });
  const about = { id, name, shortName: name };
  if (single) return { ...about, main: { ...decks[0], name }, topics: [] };
  return { ...about, main: { id: `${id}/all`, name, cards: decks.flatMap((d) => d.cards), whole: true, folder }, topics: decks };
}

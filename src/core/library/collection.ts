import type { Card } from '../parser';
import type { Side } from '../schedule';

/** A built-in deck. Adding it copies its cards into a saved deck. */
export interface Topic {
  /** Permanent, for example `de-a1-it/01`. Kept on the saved deck as `source`. */
  id: string;
  name: string;
  /** Every card has a permanent id, for example `de-a1-it/01/7`. */
  cards: Card[];
  /** The topics it's made of, for a deck with a whole level. */
  parts?: Topic[];
}

/** The decks of one level of a language. */
export interface Collection {
  /** Permanent, for example `de-a1-it`. The start of its topics' ids. */
  id: string;
  /** The level, for example `A1`. */
  name: string;
  /** Who it's for: speakers of the language the words are translated to. */
  audience: string;
  /** The side of its cards in the language being learned. */
  learning: Side;
  topics: Topic[];
}

/** Each topic has a permanent key, a name, and its cards as lines of `number|front|back`. */
export function createCollection(
  id: string,
  name: string,
  audience: string,
  learning: Side,
  topics: [key: string, name: string, cards: string][],
): Collection {
  return {
    id,
    name,
    audience,
    learning,
    topics: topics.map(([key, topicName, text]) => {
      const topicId = `${id}/${key}`;
      const cards = text
        .trim()
        .split('\n')
        .map((line) => {
          const [number, front, back] = line.split('|');
          return { id: `${topicId}/${number}`, front, back };
        });
      return { id: topicId, name: topicName, cards };
    }),
  };
}

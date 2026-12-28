import { strFromU8 } from 'fflate';

import { isTypeable } from '../answer';
import { speakable } from '../speech';
import { readAnkiPackage } from './anki';
import { parseDeck } from './text';
import type { DeckFile } from './types';
import { ImportError, isZip } from './unpack';

/** Turns a file into decks to play: an Anki package, or text with a card on each line. */

export type { DeckFile } from './types';
export { ImportError } from './unpack';

export const MAX_FILE_BYTES = 40 * 1024 * 1024;
const MAX_CARDS = 5000;
/** Longer answers are sentences to read, not words to type before they land. */
const MAX_ANSWER = 60;
const MAX_PROMPT = 150;

/** An imported deck, as it's saved. */
export interface ImportedDeck {
  id: string;
  name: string;
  topics: { name: string; cards: ImportedCard[] }[];
}

export interface ImportedCard {
  front: string;
  back: string;
  /** The name its sound is saved under. */
  sound?: string;
}

/** Reads a file. What it is shows in its first bytes, as names and types from other apps can't be trusted. */
export function readDeckFile(fileName: string, data: Uint8Array): DeckFile {
  if (data.length > MAX_FILE_BYTES) throw new ImportError('This file is too big to import.');
  const name = fileName.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_+/g, ' ').trim() || 'My deck';
  const file: DeckFile = isZip(data) ? { name, ...readAnkiPackage(data) } : { name, ...readText(data) };
  if (file.cards.length > MAX_CARDS) {
    throw new ImportError(`This deck has more than ${MAX_CARDS.toLocaleString('en')} cards, which is too many.`);
  }
  if (file.cards.length === 0) throw new ImportError('No cards with two sides of text were found in this file.');
  return file;
}

function readText(data: Uint8Array): Omit<DeckFile, 'name'> & { name?: string } {
  // Pictures, PDFs and the like. Text has no such bytes.
  if (data.subarray(0, 4096).includes(0)) throw new ImportError('Only Anki decks (.apkg) and text files (.csv, .txt) can be imported.');
  const { cards, skipped, deckName } = parseDeck(strFromU8(data));
  return {
    ...(deckName && { name: deckName }),
    cards: cards.map(({ front, back }) => ({ path: [], front: { text: front }, back: { text: back } })),
    skipped,
    readSound: () => undefined,
  };
}

export interface BuiltImport {
  deck: ImportedDeck;
  /** All cards that were left out, also those whose answer can't be typed. */
  skipped: number;
  /** The sounds to save: the name to save each under, and its name in the file. */
  sounds: Map<string, string>;
}

/** Makes decks of a file's cards. The back is typed, or the front if `swapped`. */
export function buildImport(file: DeckFile, { id, swapped }: { id: string; swapped: boolean }): BuiltImport {
  const paths = file.cards.map((c) => c.path);
  const oneRoot = paths.every((p) => p[0] === paths[0][0]);
  const topics = new Map<string, ImportedCard[]>();
  /** The name each sound is saved under. Names from the file never become file names. */
  const saved = new Map<string, string>();
  let skipped = file.skipped;

  for (const card of file.cards) {
    const [prompt, answer] = swapped ? [card.back, card.front] : [card.front, card.back];
    // Tips aren't typed. An answer that is only that is no tip.
    const typed = speakable(answer.text) || answer.text;
    if (!isTypeable(typed) || typed.length > MAX_ANSWER || prompt.text.length > MAX_PROMPT) {
      skipped++;
      continue;
    }
    const source = answer.sound ?? card.sound ?? prompt.sound;
    if (source && !saved.has(source)) saved.set(source, `${saved.size}${extension(source)}`);
    // Within a single root, its own cards are a topic with its name.
    const name = (oneRoot ? card.path.slice(1) : card.path).join(' / ') || file.name;
    const topic = topics.get(name) ?? [];
    topics.set(name, topic);
    topic.push({ front: prompt.text, back: typed, ...(source && { sound: saved.get(source)! }) });
  }

  // Anki shows decks by name, so people number them. The app numbers them itself.
  const sorted = [...topics].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  const numbered = sorted.length > 1 && sorted.every(([name]) => /^\d+[.)]?\s+\S/.test(name));
  return {
    deck: {
      id,
      name: file.name,
      topics: sorted.map(([name, cards]) => ({ name: numbered ? name.replace(/^\d+[.)]?\s+/, '') : name, cards })),
    },
    skipped,
    sounds: new Map([...saved].map(([source, name]) => [name, source])),
  };
}

/** Players need it to know the format. Anything odd is dropped. */
function extension(name: string): string {
  return /\.(mp3|ogg|oga|opus|wav|m4a|aac|flac|3gp)$/i.exec(name)?.[0].toLowerCase() ?? '';
}

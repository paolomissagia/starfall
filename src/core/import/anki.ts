import { strFromU8 } from 'fflate';

import { Sqlite, type Value } from './sqlite';
import { cleanField } from './text';
import type { DeckFile, RawCard, RawSide } from './types';
import { ImportError, isZstd, unzstd, Zip } from './unpack';

/**
 * Reads Anki packages (.apkg). There are three generations, and a newer one also has a file for
 * older versions of Anki that holds nothing but a note saying to update:
 *
 * - `collection.anki21b`: compressed with zstd. What Anki exports by default.
 * - `collection.anki21`: with "Support older Anki versions" on.
 * - `collection.anki2`: the oldest, and what scripts/anki.mjs makes.
 */

const MAX_COLLECTION = 60 * 1024 * 1024;
const MAX_MEDIA_LIST = 10 * 1024 * 1024;
const MAX_SOUND = 5 * 1024 * 1024;

const CLOZE = 1;
/** Decks without a home of their own all have this id, so it says nothing about which deck it is. */
const DEFAULT_DECK = 1;

export function readAnkiPackage(data: Uint8Array): Omit<DeckFile, 'name'> & { name?: string } {
  const zip = new Zip(data);
  const db = new Sqlite(readCollection(zip));
  const { deckNames, clozeTypes } = db.has('notetypes') ? readTables(db) : readJson(db);

  // A note's first card decides which deck it's in.
  const deckOf = new Map<Value, { ord: number; deck: number }>();
  for (const [, note, deck, ord] of db.rows('cards')) {
    const first = deckOf.get(note);
    if (!first || Number(ord) < first.ord) deckOf.set(note, { ord: Number(ord), deck: Number(deck) });
  }

  const notes = db.rows('notes').map((row) => ({
    id: row[0],
    type: Number(row[2]),
    fields: String(row[6]).split('\x1f').map(readSide),
  }));
  const sides = pickSides(notes);

  const cards: RawCard[] = [];
  let skipped = 0;
  for (const { id, type, fields } of notes) {
    const picked = sides.get(type);
    const deck = deckOf.get(id);
    if (!picked || !deck || clozeTypes.has(type) || !fields[picked[0]]?.text || !fields[picked[1]]?.text) {
      skipped++;
      continue;
    }
    const [front, back] = picked;
    const sound = fields.find((f, i) => f.sound && i !== front && i !== back)?.sound;
    cards.push({ path: deckNames.get(deck.deck) ?? ['Default'], front: fields[front], back: fields[back], ...(sound && { sound }) });
  }

  const roots = new Set(cards.map((c) => c.path[0]));
  const [root] = roots;
  const rootId = [...deckNames].find(([, path]) => path.length === 1 && path[0] === root)?.[0];
  const known = roots.size === 1 && rootId !== undefined && rootId !== DEFAULT_DECK;
  const media = readMediaList(zip);
  return {
    ...(known && { name: root, key: `anki-${rootId}` }),
    cards,
    skipped,
    readSound(name) {
      const entry = media.get(name);
      const file = entry === undefined ? undefined : zip.read(entry, MAX_SOUND);
      return file && isZstd(file) ? unzstd(file, MAX_SOUND) : file;
    },
  };
}

function readCollection(zip: Zip): Uint8Array {
  const newest = zip.read('collection.anki21b', MAX_COLLECTION);
  if (newest) return unzstd(newest, MAX_COLLECTION);
  const older = zip.read('collection.anki21', MAX_COLLECTION) ?? zip.read('collection.anki2', MAX_COLLECTION);
  if (!older) throw new ImportError('This isn’t an Anki deck.');
  return older;
}

interface Names {
  /** The path of each deck, by id. */
  deckNames: Map<number, string[]>;
  /** Note types with gaps to fill in, which make no sense here. */
  clozeTypes: Set<number>;
}

/** Newer collections have a table for each kind of thing. */
function readTables(db: Sqlite): Names {
  const deckNames = new Map(db.rows('decks').map(([id, name]) => [Number(id), String(name).split('\x1f')]));
  const clozeTypes = new Set<number>();
  for (const [id, , , , config] of db.rows('notetypes')) {
    const kind = config instanceof Uint8Array ? messageFields(config).find((f) => f.id === 1)?.value : 0;
    if (kind === CLOZE) clozeTypes.add(Number(id));
  }
  return { deckNames, clozeTypes };
}

/** Older ones have it all as JSON in the only row of `col`. */
function readJson(db: Sqlite): Names {
  try {
    const [col] = db.rows('col');
    const models = JSON.parse(String(col[9])) as Record<string, { type?: number }>;
    const decks = JSON.parse(String(col[10])) as Record<string, { name: string }>;
    return {
      deckNames: new Map(Object.entries(decks).map(([id, deck]) => [Number(id), String(deck.name).split('::')])),
      clozeTypes: new Set(Object.entries(models).flatMap(([id, model]) => (model.type === CLOZE ? [Number(id)] : []))),
    };
  } catch {
    throw new ImportError('The collection in this file is damaged.');
  }
}

/** Sound files by name, each with the archive entry that holds it. */
function readMediaList(zip: Zip): Map<string, string> {
  const media = new Map<string, string>();
  let list = zip.read('media', MAX_MEDIA_LIST);
  if (!list || list.length === 0) return media;
  try {
    if (!isZstd(list)) {
      for (const [entry, name] of Object.entries(JSON.parse(strFromU8(list)) as Record<string, string>)) media.set(name, entry);
      return media;
    }
    list = unzstd(list, MAX_MEDIA_LIST);
    messageFields(list).forEach(({ value }, i) => {
      const name = value instanceof Uint8Array && messageFields(value).find((f) => f.id === 1)?.value;
      if (name instanceof Uint8Array) media.set(strFromU8(name), String(i));
    });
  } catch {
    // The words are worth having without their sounds.
    media.clear();
  }
  return media;
}

/** The fields of a protobuf message, in order. */
function messageFields(bytes: Uint8Array): { id: number; value: number | Uint8Array }[] {
  const fields: { id: number; value: number | Uint8Array }[] = [];
  let at = 0;
  const varint = () => {
    let value = 0;
    for (let scale = 1; at < bytes.length; scale *= 128) {
      const byte = bytes[at++];
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) break;
    }
    return value;
  };
  while (at < bytes.length) {
    const tag = varint();
    const id = Math.floor(tag / 8);
    const wire = tag % 8;
    if (wire === 0) {
      fields.push({ id, value: varint() });
    } else {
      const length = wire === 2 ? varint() : wire === 1 ? 8 : 4;
      fields.push({ id, value: bytes.subarray(at, at + length) });
      at += length;
    }
  }
  return fields;
}

function readSide(field: string): RawSide {
  const sound = /\[sound:([^\]]+)\]/i.exec(field)?.[1];
  return { text: cleanField(field), ...(sound && { sound: cleanField(sound) }) };
}

/**
 * Which two fields of each note type to use: the first two that mostly hold words. That passes
 * over sounds, pictures and numbering, unless there's nothing else.
 */
function pickSides(notes: readonly { type: number; fields: RawSide[] }[]): Map<number, [number, number]> {
  const counts = new Map<number, { notes: number; words: number[]; text: number[] }>();
  for (const { type, fields } of notes) {
    let count = counts.get(type);
    if (!count) counts.set(type, (count = { notes: 0, words: [], text: [] }));
    count.notes++;
    fields.forEach(({ text }, i) => {
      count.words[i] = (count.words[i] ?? 0) + (/\p{L}/u.test(text) ? 1 : 0);
      count.text[i] = (count.text[i] ?? 0) + (text ? 1 : 0);
    });
  }
  const sides = new Map<number, [number, number]>();
  for (const [type, { notes: total, words, text }] of counts) {
    const wordy = words.flatMap((n, i) => (n * 2 >= total ? [i] : []));
    const any = text.flatMap((n, i) => (n > 0 ? [i] : []));
    const picked = wordy.length >= 2 ? wordy : any;
    if (picked.length >= 2) sides.set(type, [picked[0], picked[1]]);
  }
  return sides;
}

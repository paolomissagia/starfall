#!/usr/bin/env node
/**
 * Checks the decks in decks/ and builds src/core/library/decks.json, which the app reads.
 *
 * Usage:
 *   node scripts/decks.mjs           # number new cards, check everything, build
 *   node scripts/decks.mjs --check   # change nothing; fail if a deck is wrong or not built (npm test runs this)
 *
 * A card's id is permanent, because players' progress is saved under it. Rows without an id get the
 * deck's next number. decks/last-ids.json remembers the highest one ever used, so the number of a
 * removed card is never given to another.
 *
 * A card moved to another deck gets a new id there. decks/moved.json says which one it had first, as
 * `new: first`, so Anki still recognises it.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DECKS_DIR = path.join(ROOT_DIR, 'decks');
const MOVED = path.join(DECKS_DIR, 'moved.json');
const LAST_IDS = path.join(DECKS_DIR, 'last-ids.json');
const OUTPUT = path.join(ROOT_DIR, 'src/core/library/decks.json');
const HEADER = 'id,front,back';

const check = process.argv.includes('--check');
const errors = [];
/** Path -> contents of every file this run would write. */
const files = new Map();

const levels = JSON.parse(readFileSync(path.join(DECKS_DIR, 'index.json'), 'utf8'));
const lastIds = existsSync(LAST_IDS) ? JSON.parse(readFileSync(LAST_IDS, 'utf8')) : {};
/** The ? or ! at the end, before any tip. */
const endMark = (text) => /[?!]?$/.exec(text.replace(/\s*\([^()]*\)/g, ''))[0];
/** The fields of a CSV line. One in double quotes can contain commas. */
const splitRow = (line) => [...line.matchAll(/(?<=^|[,;])(?:\s*"([^"]*)"\s*|([^,;]*))(?=[,;]|$)/g)].map((m) => m[1] ?? m[2]);
const quoted = (field) => (String(field).includes(',') ? `"${field}"` : field);
const isId = (id) => /^[a-z0-9-]+$/.test(id);

/**
 * Reads a deck's rows as [id, front, back]. New cards get their id here. `fronts` has the level's
 * fronts so far, with where each one is: a level is also played as one deck, so one may only repeat
 * with the same back, for a word that belongs to two topics.
 */
function readCards(file, deckId, fronts, learning) {
  const where = path.relative(ROOT_DIR, file);
  // Spreadsheets may add a byte order mark, quotes, or semicolons for commas.
  const lines = readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/);
  const rows = lines.map((line) =>
    splitRow(line).map((field) => field.normalize('NFC').replace(/\s+/g, ' ').trim()),
  );
  if (rows[0].join(',') !== HEADER) errors.push(`${where}: the first line must be ${HEADER}`);

  const cards = [];
  const ids = new Set();
  const known = lastIds[deckId] ?? 0;
  let last = known;
  rows.slice(1).forEach((row, i) => {
    if (row.every((field) => !field)) return;
    const problem = (text) => errors.push(`${where}:${i + 2}: ${text}`);
    const [id, front, back] = row;
    if (row.length !== 3) return problem('needs exactly id, front and back; put double quotes around a text with a comma');
    if (!front || !back) return problem('the front or the back is empty');
    if (/[|.";]/.test(front + back)) problem('a card can’t contain a full stop, a semicolon, a double quote or |');
    const [learned, known] = learning === 'front' ? [front, back] : [back, front];
    if (/[()]/.test(learned)) problem(`“${learned}” is typed, so it can’t have a tip in parentheses`);
    // Marks count in answers, and the prompt is how a player knows one is needed.
    if (endMark(learned) !== endMark(known)) problem(`“${front}” and “${back}” must end with the same mark`);
    if (learned.includes(',') && !known.includes(',')) problem(`“${learned}” needs a comma, so “${known}” must have one too`);
    const key = front.toLowerCase();
    const same = fronts.get(key);
    if (!same) fronts.set(key, { front, back, at: `${where}:${i + 2}` });
    else if (same.front !== front || same.back !== back) problem(`“${front}” is already the front of the card at ${same.at}; add a tip in parentheses to tell them apart`);
    if (!id) return cards.push([++last, front, back]);
    if (!/^[1-9]\d*$/.test(id) || Number(id) > known) return problem(`id ${id} was never given out; leave it empty for a new card`);
    if (ids.has(id)) problem(`id ${id} is used twice`);
    ids.add(id);
    cards.push([Number(id), front, back]);
  });
  if (cards.length === 0) errors.push(`${where}: has no cards`);
  lastIds[deckId] = last;
  files.set(file, `${[HEADER, ...cards.map((card) => card.map(quoted).join(','))].join('\n')}\n`);
  return cards;
}

const levelIds = new Set();
const built = levels.map((level) => {
  if (!isId(level.id) || levelIds.has(level.id)) errors.push(`decks/index.json: level id “${level.id}” is invalid or used twice`);
  levelIds.add(level.id);
  for (const key of ['language', 'speakers', 'name']) {
    if (!level[key]) errors.push(`decks/index.json: ${level.id} has no ${key}`);
  }
  if (!/^[a-z]{2}$/.test(level.code)) errors.push(`decks/index.json: ${level.id} needs a two-letter language code`);
  if (!['front', 'back'].includes(level.learning)) errors.push(`decks/index.json: ${level.id} needs learning set to front or back`);
  if (!level.decks?.length) errors.push(`decks/index.json: ${level.id} has no decks`);

  const dir = path.join(DECKS_DIR, level.id);
  const listed = new Set();
  const fronts = new Map();
  const decks = (level.decks ?? []).flatMap(({ id, name }) => {
    // `all` is the id of the deck with the whole level.
    if (!isId(id) || id === 'all' || listed.has(id)) errors.push(`decks/index.json: deck id “${level.id}/${id}” is invalid or used twice`);
    listed.add(id);
    if (!name) errors.push(`decks/index.json: ${level.id}/${id} has no name`);
    const file = path.join(dir, `${id}.csv`);
    if (!existsSync(file)) {
      errors.push(`${path.relative(ROOT_DIR, file)} is missing`);
      return [];
    }
    return [{ id, name, cards: readCards(file, `${level.id}/${id}`, fronts, level.learning) }];
  });
  for (const file of existsSync(dir) ? readdirSync(dir) : []) {
    if (file.endsWith('.csv') && !listed.has(file.slice(0, -4))) errors.push(`decks/${level.id}/${file} is not listed in decks/index.json`);
  }
  return { ...level, decks };
});

const moved = JSON.parse(readFileSync(MOVED, 'utf8'));
const cardIds = new Set(built.flatMap((level) => level.decks.flatMap((deck) => deck.cards.map(([id]) => `${level.id}/${deck.id}/${id}`))));
const firstIds = new Set();
for (const [now, first] of Object.entries(moved)) {
  const [, deckId, number] = /^(.+)\/(\d+)$/.exec(first) ?? [];
  if (!cardIds.has(now)) errors.push(`decks/moved.json: there is no card ${now}`);
  if (!(Number(number) >= 1 && Number(number) <= lastIds[deckId])) errors.push(`decks/moved.json: ${first} was never given out`);
  if (cardIds.has(first)) errors.push(`decks/moved.json: ${first} is still in its deck`);
  if (firstIds.has(first)) errors.push(`decks/moved.json: ${first} is there twice`);
  if (moved[first]) errors.push(`decks/moved.json: ${now} must have its first id, ${moved[first]}`);
  firstIds.add(first);
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}

files.set(LAST_IDS, `${JSON.stringify(lastIds, null, 2)}\n`);
// One card a line, so changes are easy to review.
files.set(OUTPUT, `${JSON.stringify(built, null, 1).replace(/\[\s+(\d+),\s+(".*"),\s+(".*")\s+\]/g, '[$1, $2, $3]')}\n`);

const changed = [...files].filter(([file, text]) => !existsSync(file) || readFileSync(file, 'utf8') !== text);
if (check && changed.length > 0) {
  const names = changed.map(([file]) => path.relative(ROOT_DIR, file)).join(', ');
  console.error(`The decks aren't built (${names}). Run: node scripts/decks.mjs`);
  process.exit(1);
}
for (const [file, text] of changed) writeFileSync(file, text);
const count = built.reduce((n, level) => n + level.decks.reduce((m, deck) => m + deck.cards.length, 0), 0);
console.log(`${count} cards in ${built.reduce((n, l) => n + l.decks.length, 0)} decks${changed.length > 0 ? ', built' : ', up to date'}.`);

#!/usr/bin/env node
/**
 * Exports each level, with its recordings, as an Anki package: dist/<level>.apkg, for example dist/german-a1-italian.apkg.
 * The package stands on its own, so nothing in it mentions Starfall.
 *
 * Usage:
 *   node scripts/anki.mjs     # after scripts/decks.mjs and scripts/audio.mjs
 *
 * A level is one Anki deck with a subdeck per topic. Each word is a note with one card: the player
 * sees the language they know and types the one they're learning. Anki matches notes by guid and
 * note type by id, and both come from our permanent ids, so importing a newer package updates the
 * words and keeps the player's Anki progress. A moved word keeps its first id (decks/moved.json). Anki
 * leaves its card in the old subdeck, but updates its tag.
 *
 * Vercel runs this after the web build (vercel.json), so the website always has the current packages
 * for the app to link to.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import { zipSync } from 'fflate';

import { ankiFileName } from '../src/core/anki.ts';
import { speakable } from '../src/core/speech.ts';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'dist');
const SEPARATOR = '\x1f';

const levels = JSON.parse(readFileSync(path.join(ROOT_DIR, 'src/core/library/decks.json'), 'utf8'));
/** The first id of each word that was moved to another deck. */
const moved = JSON.parse(readFileSync(path.join(ROOT_DIR, 'decks/moved.json'), 'utf8'));
const recordings = readRecordings();
const now = Date.now();
const seconds = Math.floor(now / 1000);

const sha1 = (text) => createHash('sha1').update(text).digest('hex');
/** A permanent id in the range Anki uses, which is a time in milliseconds. */
const stableId = (text) => 1_600_000_000_000 + parseInt(sha1(text).slice(0, 9), 16);
/**
 * The known side, with its tip where Anki shows it (the note type's CSS) but never expects it to be
 * typed, for players who turn the cards around. A field of its own would change the note type, and
 * then Anki no longer updates the notes players already have.
 */
const withTip = (text) => escapeHtml(text).replace(/\s*\(([^()]*)\)/g, '<span data-tip="$1"></span>');
const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The recordings the app uses, by language code: word -> path from the project's root. */
function readRecordings() {
  const source = readFileSync(path.join(ROOT_DIR, 'src/audio/recordings.ts'), 'utf8');
  const byLanguage = {};
  for (const [, word, file, code] of source.matchAll(/'((?:[^'\\]|\\.)*)': require\('\.\.\/\.\.\/(assets\/audio\/([^/]+)\/[^']+)'\)/g)) {
    (byLanguage[code] ??= new Map()).set(word.replace(/\\(.)/g, '$1'), file);
  }
  return byLanguage;
}

/**
 * Anki's own "Basic (type in the answer)", plus the recording. It needs a field of its own: Anki
 * doesn't play one that's in the typed field. It plays with the answer, so it never gives it away.
 */
function noteType(level) {
  const field = (name, ord) => ({ name, ord, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] });
  const template = {
    name: 'Card 1',
    ord: 0,
    qfmt: '{{Front}}\n\n{{type:Back}}',
    afmt: '{{Front}}\n\n<hr id=answer>\n\n{{type:Back}}\n\n{{Audio}}',
    bqfmt: '',
    bafmt: '',
    did: null,
  };
  return {
    id: stableId(`${level.id}/type-in-the-answer`),
    name: 'Basic (type in the answer, with audio)',
    type: 0,
    mod: seconds,
    usn: -1,
    sortf: 0,
    did: 1,
    tmpls: [template],
    flds: ['Front', 'Back', 'Audio'].map(field),
    css: '.card {\n    font-family: arial;\n    font-size: 20px;\n    line-height: 1.5;\n    text-align: center;\n    color: black;\n    background-color: white;\n}\n[data-tip]::after {\n    content: " (" attr(data-tip) ")";\n}\n',
    latexPre: '',
    latexPost: '',
    latexsvg: false,
    req: [[0, 'any', [0]]],
    tags: [],
    vers: [],
  };
}

function ankiDeck(id, name) {
  const today = [0, 0];
  return {
    id, name, mod: seconds, usn: -1, desc: '', dyn: 0, conf: 1, collapsed: false, browserCollapsed: false,
    newToday: today, revToday: today, lrnToday: today, timeToday: today, extendNew: 0, extendRev: 0,
  };
}

const DECK_OPTIONS = {
  id: 1, name: 'Default', mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true, dyn: false,
  new: { delays: [1, 10], ints: [1, 4, 7], initialFactor: 2500, order: 1, perDay: 20, bury: true, separate: true },
  rev: { perDay: 200, ease4: 1.3, fuzz: 0.05, ivlFct: 1, maxIvl: 36500, bury: true, minSpace: 1, hardFactor: 1.2 },
  lapse: { delays: [10], mult: 0, minInt: 1, leechFails: 8, leechAction: 1 },
};

/** Anki's collection format, version 11: old, and read by every version of Anki. */
const SCHEMA = `
CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
CREATE INDEX ix_notes_usn on notes (usn);
CREATE INDEX ix_cards_usn on cards (usn);
CREATE INDEX ix_revlog_usn on revlog (usn);
CREATE INDEX ix_cards_nid on cards (nid);
CREATE INDEX ix_cards_sched on cards (did, queue, due);
CREATE INDEX ix_revlog_cid on revlog (cid);
CREATE INDEX ix_notes_csum on notes (csum);
`;

function exportLevel(level, workDir) {
  const type = noteType(level);
  const root = `${level.language} ${level.name}`;
  const rootId = stableId(level.id);
  const decks = { 1: ankiDeck(1, 'Default'), [rootId]: ankiDeck(rootId, root) };
  const media = new Map();
  const missing = [];
  let position = 0;

  const db = new DatabaseSync(path.join(workDir, 'collection.anki2'));
  db.exec(SCHEMA);
  db.exec('BEGIN');
  const addNote = db.prepare("INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, ?, 0, '')");
  const addCard = db.prepare("INSERT INTO cards VALUES (?, ?, ?, ?, ?, -1, 0, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, '')");
  level.decks.forEach((deck, i) => {
    const deckId = stableId(`${level.id}/${deck.id}`);
    // Anki sorts decks by name, so a number keeps them in our order.
    decks[deckId] = ankiDeck(deckId, `${root}::${String(i + 1).padStart(2, '0')} ${deck.name}`);
    for (const [id, front, back] of deck.cards) {
      const [learned, known] = level.learning === 'front' ? [front, back] : [back, front];
      const word = speakable(learned);
      const file = recordings[level.code]?.get(word);
      if (file) media.set(file, `${level.code}-${path.basename(file)}`);
      else if (word) missing.push(word);

      const cardId = `${level.id}/${deck.id}/${id}`;
      const key = moved[cardId] ?? cardId;
      const noteId = stableId(key);
      const sound = file ? `[sound:${media.get(file)}]` : '';
      // Without tips in parentheses: Anki would expect them to be typed.
      const fields = [withTip(known), escapeHtml(word), sound];
      const checksum = parseInt(sha1(speakable(known)).slice(0, 8), 16);
      position++;
      addNote.run(noteId, key, type.id, seconds, ` ${level.id}::${deck.id} `, fields.join(SEPARATOR), speakable(known), checksum);
      addCard.run(stableId(`${key}/0`), noteId, deckId, 0, seconds, position);
    }
  });
  if (missing.length > 0) throw new Error(`${level.id}: no recording of ${missing.join(', ')}. Run node scripts/audio.mjs`);

  const conf = {
    activeDecks: [1], curDeck: 1, curModel: String(type.id), nextPos: position + 1, newSpread: 0, collapseTime: 1200,
    timeLim: 0, estTimes: true, dueCounts: true, sortType: 'noteFld', sortBackwards: false, addToCur: true,
  };
  db.prepare('INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, ?)').run(
    seconds, now, now, JSON.stringify(conf), JSON.stringify({ [type.id]: type }), JSON.stringify(decks), JSON.stringify({ 1: DECK_OPTIONS }), '{}',
  );
  db.exec('COMMIT');
  db.close();

  // In a package, media files are named 0, 1, 2…, and `media` has their real names. MP3s don't get smaller.
  const names = {};
  const files = { 'collection.anki2': readFileSync(path.join(workDir, 'collection.anki2')) };
  [...media].forEach(([file, name], i) => {
    names[i] = name;
    files[i] = [readFileSync(path.join(ROOT_DIR, file)), { level: 0 }];
  });
  files.media = Buffer.from(JSON.stringify(names));

  mkdirSync(OUTPUT_DIR, { recursive: true });
  const output = path.join(OUTPUT_DIR, ankiFileName(level));
  writeFileSync(output, zipSync(files));
  console.log(`${path.relative(ROOT_DIR, output)}: ${position} cards, ${media.size} recordings.`);
}

for (const level of levels) {
  const workDir = mkdtempSync(path.join(tmpdir(), 'starfall-anki-'));
  try {
    exportLevel(level, workDir);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

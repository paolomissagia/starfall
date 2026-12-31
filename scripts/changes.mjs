#!/usr/bin/env node
/**
 * Prints what changed in the decks since the last version, for the notes of the GitHub release.
 *
 * Usage:
 *   node scripts/changes.mjs   # after bumping the version and running scripts/decks.mjs
 *
 * It compares the decks with the ones at the tag of the last version.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DECKS = 'src/core/library/decks.json';
const MOVED = 'decks/moved.json';

const git = (...args) => execFileSync('git', args, { cwd: ROOT_DIR, encoding: 'utf8', maxBuffer: 1e8 }).trim();
const read = (file) => JSON.parse(readFileSync(path.join(ROOT_DIR, file), 'utf8'));

const { version } = read('app.json').expo;
if (git('tag', '--list', `v${version}`)) {
  console.error(`${version} is already released. Bump the version in app.json, package.json and package-lock.json first.`);
  process.exit(1);
}
const lastTag = git('describe', '--tags', '--abbrev=0', '--match', 'v*');
const readOld = (file) => (git('ls-tree', '--name-only', lastTag, file) ? JSON.parse(git('show', `${lastTag}:${file}`)) : undefined);

/** Every word of a level by its first id, which it keeps when it's moved. */
function wordsOf(level, moved) {
  const words = new Map();
  for (const deck of level?.decks ?? []) {
    for (const [n, front, back] of deck.cards) {
      const id = `${level.id}/${deck.id}/${n}`;
      const [learned, known] = level.learning === 'front' ? [front, back] : [back, front];
      words.set(moved[id] ?? id, { learned, known, deckId: deck.id, deck: deck.name });
    }
  }
  return words;
}

const oldLevels = readOld(DECKS) ?? [];
const oldMoved = readOld(MOVED) ?? {};
const moved = read(MOVED);

const levels = read(DECKS).flatMap((level) => {
  const before = wordsOf(oldLevels.find((l) => l.id === level.id), oldMoved);
  const after = wordsOf(level, moved);
  const kept = [...after].flatMap(([id, word]) => (before.has(id) ? [[before.get(id), word]] : []));
  const movedTo = new Map();
  for (const [was, is] of kept) {
    if (was.deckId === is.deckId) continue;
    if (!movedTo.has(is.deckId)) movedTo.set(is.deckId, { deck: is.deck, tag: `${level.id}::${is.deckId}`, words: [] });
    movedTo.get(is.deckId).words.push(is.learned);
  }
  const change = {
    added: [...after].filter(([id]) => !before.has(id)).map(([, word]) => word.learned),
    moved: [...movedTo.values()],
    changed: kept.filter(([was, is]) => was.learned !== is.learned || was.known !== is.known).map(([, is]) => is.learned),
    removed: [...before].filter(([id]) => !after.has(id)).map(([, word]) => word.learned),
  };
  const any = [change.added, change.moved, change.changed, change.removed].some((list) => list.length > 0);
  return any ? [{ name: `${level.language} ${level.name}`, change }] : [];
});

if (levels.length === 0) console.log(`The decks haven't changed since ${lastTag}.`);
for (const { name, change } of levels) {
  const line = (title, words, note = '') => words.length > 0 && console.log(`- **${title} (${words.length}):** ${words.join(', ')}${note}`);
  console.log(`## ${name}\n`);
  line('Added', change.added);
  for (const { deck, tag, words } of change.moved) line(`Moved to ${deck}`, words, ` (in Anki: \`tag:${tag}\`)`);
  line('Changed', change.changed);
  line('Removed', change.removed);
}
if (levels.some(({ change }) => change.moved.length > 0)) {
  console.log('\nAnki leaves moved words in their old subdeck. To move them, search for the tag in the card browser, select all the cards and use Change Deck.');
}

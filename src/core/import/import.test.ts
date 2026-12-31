// @ts-expect-error The app is typed without Node, which only the tests use.
import { existsSync, readFileSync, rmSync } from 'node:fs';
// @ts-expect-error
import { tmpdir } from 'node:os';
// @ts-expect-error
import { DatabaseSync } from 'node:sqlite';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { buildImport, ImportError, readDeckFile, type DeckFile } from '.';
import { Sqlite } from './sqlite';
import { unzstd, Zip } from './unpack';

const read = (path: string) => new Uint8Array(readFileSync(path));
const fixture = (name: string) => read(`src/core/import/fixtures/${name}`);
const build = (file: DeckFile, swapped = false) => buildImport(file, { id: 'x', swapped });

/** An SQLite file made with SQL. */
function sqlite(sql: string, pageSize = 4096): Uint8Array {
  const path = `${tmpdir()}/starfall-test-${Math.random().toString(36).slice(2)}.db`;
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA page_size = ${pageSize}; ${sql}`);
  db.close();
  const bytes = read(path);
  rmSync(path);
  return bytes;
}

interface Note {
  fields: string[];
  deck?: number;
  type?: number;
}

/** A package in the oldest format. */
function anki(notes: Note[], decks: Record<number, string> = { 5: 'Tedesco' }, files: Record<string, Uint8Array> = {}) {
  const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;
  const json = (o: unknown) => quote(JSON.stringify(o));
  const names = Object.fromEntries(Object.entries(decks).map(([id, name]) => [id, { name }]));
  const rows = notes
    .map(
      ({ fields, deck = 5, type = 1 }, i) =>
        `INSERT INTO notes VALUES (${i + 1}, 'g', ${type}, 0, 0, '', ${quote(fields.join('\x1f')).replace(/\x1f/g, "' || char(31) || '")});
         INSERT INTO cards VALUES (${i + 1}, ${i + 1}, ${deck}, 0);`,
    )
    .join('\n');
  const collection = sqlite(`
    CREATE TABLE col (id integer primary key, a, b, c, d, e, f, g, h, models text, decks text);
    CREATE TABLE notes (id integer primary key, guid text, mid integer, mod integer, usn integer, tags text, flds text);
    CREATE TABLE cards (id integer primary key, nid integer, did integer, ord integer);
    INSERT INTO col VALUES (1, 0, 0, 0, 0, 0, 0, 0, 0, ${json({ 1: { type: 0 }, 2: { type: 1 } })}, ${json(names)});
    ${rows}`);
  return zipSync({ 'collection.anki2': collection, media: strToU8('{}'), ...files });
}

describe('packages made by Anki 26.11', () => {
  it.each(['anki-26.apkg', 'anki-26-legacy.apkg'])('%s', (name) => {
    const file = readDeckFile('some name.apkg', fixture(name));
    const { deck, skipped, sounds } = build(file);
    expect(file.key).toMatch(/^anki-\d{13}$/);
    expect(deck).toEqual({
      id: 'x',
      name: 'Tedesco',
      topics: [
        {
          name: 'Animali',
          cards: [
            { front: 'il cane', back: 'der Hund', sound: '0.mp3' },
            { front: 'la casa', back: 'das Haus' },
          ],
        },
        // The number and the sound in other fields are passed over, and tips aren't typed.
        {
          name: 'Altro / Extra',
          cards: [
            { front: 'il gatto', back: 'die Katze', sound: '1.mp3' },
            { front: 'chi?', back: 'wer?' },
          ],
        },
      ],
    });
    // The gap to fill in and the picture.
    expect(skipped).toBe(2);
    expect([...sounds]).toEqual([['0.mp3', 'hund.mp3'], ['1.mp3', 'katze.mp3']]);
    expect(file.readSound('katze.mp3')).toEqual(strToU8('ID3' + 'katze'.repeat(300)));
    expect(file.readSound('missing.mp3')).toBeUndefined();
  });

  it('reads our own package, if it was made', () => {
    const path = 'dist/german-a1-italian.apkg';
    if (!existsSync(path)) return;
    const file = readDeckFile('german-a1-italian.apkg', read(path));
    const { deck, skipped, sounds } = build(file);
    expect(deck.name).toBe('German A1');
    expect(deck.topics[0].name).toBe('Saluti e frasi utili');
    const cards = deck.topics.flatMap((t) => t.cards);
    // Not the exact numbers: the package may be from before the last change to the decks.
    expect(deck.topics.length).toBeGreaterThan(10);
    expect(cards.length).toBeGreaterThan(500);
    expect(skipped).toBe(0);
    expect(cards.every((c) => c.sound)).toBe(true);
    for (const source of sounds.values()) expect(file.readSound(source)!.length).toBeGreaterThan(1000);
  });
});

describe('Anki decks', () => {
  it('swaps the sides before taking tips off the typed one', () => {
    const file = readDeckFile('a.apkg', anki([{ fields: ['ciao (quando arrivi)', 'hallo (informale)'] }]));
    expect(build(file).deck.topics[0].cards).toEqual([{ front: 'ciao (quando arrivi)', back: 'hallo' }]);
    expect(build(file, true).deck.topics[0].cards).toEqual([{ front: 'hallo (informale)', back: 'ciao' }]);
  });

  it('reads the tips of our own packages', () => {
    const file = readDeckFile('a.apkg', anki([{ fields: ['potere<span data-tip="avere il permesso"></span>', 'dürfen'] }]));
    expect(build(file).deck.topics[0].cards).toEqual([{ front: 'potere (avere il permesso)', back: 'dürfen' }]);
    expect(build(file, true).deck.topics[0].cards).toEqual([{ front: 'dürfen', back: 'potere' }]);
  });

  it('never says which deck it is for the Default deck or several decks at once', () => {
    const inDefault = readDeckFile('My words.apkg', anki([{ fields: ['a', 'b'], deck: 1 }], { 1: 'Default' }));
    expect(inDefault).toMatchObject({ name: 'My words' });
    expect(inDefault.key).toBeUndefined();

    const several = readDeckFile('Both.apkg', anki([{ fields: ['a', 'b'] }, { fields: ['c', 'd'], deck: 6 }], { 5: 'One', 6: 'Two::Sub' }));
    expect(several.key).toBeUndefined();
    expect(build(several).deck).toMatchObject({ name: 'Both', topics: [{ name: 'One' }, { name: 'Two / Sub' }] });
  });

  it('keeps cards that are in a deck itself next to its subdecks', () => {
    const file = readDeckFile('a.apkg', anki([{ fields: ['a', 'b'] }, { fields: ['c', 'd'], deck: 6 }], { 5: 'One', 6: 'One::Sub' }));
    expect(build(file).deck.topics.map((t) => t.name)).toEqual(['One', 'Sub']);
  });

  it('uses numbers when there is nothing else, as in a deck about numbers', () => {
    const file = readDeckFile('a.apkg', anki([{ fields: ['1', 'eins'] }, { fields: ['2', 'zwei'] }]));
    expect(build(file).deck.topics[0].cards[1]).toEqual({ front: '2', back: 'zwei' });
  });

  it('leaves out answers nobody can type', () => {
    const file = readDeckFile('a.apkg', anki([
      { fields: ['a', 'b'] },
      { fields: ['c', 'x'.repeat(61)] },
      { fields: ['d', '​­'] },
      { fields: ['e', ''] },
      { fields: ['Der {{c1::Hund}}', 'x'], type: 2 },
    ]));
    expect(build(file)).toMatchObject({ skipped: 4, deck: { topics: [{ cards: [{ front: 'a' }] }] } });
  });

  it('never uses a name from the file for a saved sound', () => {
    const evil = '../../../evil.sh';
    const file = readDeckFile('a.apkg', anki([{ fields: ['a', `b[sound:${evil}]`] }], undefined, {
      media: strToU8(JSON.stringify({ 0: evil })),
      0: strToU8('sound'),
    }));
    expect([...build(file).sounds]).toEqual([['0', evil]]);
    expect(file.readSound(evil)).toEqual(strToU8('sound'));
  });

  it('reads the words when the list of sounds is damaged', () => {
    const file = readDeckFile('a.apkg', anki([{ fields: ['a', 'b[sound:x.mp3]'] }], undefined, { media: strToU8('{oops') }));
    expect(file.cards).toHaveLength(1);
    expect(file.readSound('x.mp3')).toBeUndefined();
  });
});

describe('text files', () => {
  it('are one deck, named after the file', () => {
    const file = readDeckFile('unit_3 verbs.csv', strToU8('andare;gehen\nfare (qualcosa);machen'));
    expect(file.key).toBeUndefined();
    expect(build(file).deck).toEqual({
      id: 'x',
      name: 'unit 3 verbs',
      topics: [{ name: 'unit 3 verbs', cards: [{ front: 'andare', back: 'gehen' }, { front: 'fare (qualcosa)', back: 'machen' }] }],
    });
  });
});

describe('files that can’t be imported', () => {
  const fails = (data: Uint8Array, message: RegExp) => {
    expect(() => readDeckFile('x', data)).toThrow(ImportError);
    expect(() => readDeckFile('x', data)).toThrow(message);
  };

  it('say what is wrong', () => {
    fails(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1]), /Only Anki decks/);
    fails(strToU8('just one column'), /No cards/);
    fails(zipSync({ 'word/document.xml': strToU8('<x/>') }), /isn’t an Anki deck/);
    fails(zipSync({ 'collection.anki2': strToU8('not a database'.repeat(20)) }), /damaged/);
    fails(strToU8('a,b\n'.repeat(5001)), /more than 5,000/);
  });

  it('fail cleanly wherever the file is cut off or changed', () => {
    for (const name of ['anki-26.apkg', 'anki-26-legacy.apkg']) {
      const good = fixture(name);
      for (let i = 1; i < 60; i++) {
        const cut = good.slice(0, Math.floor((good.length * i) / 60));
        const changed = good.slice();
        for (let k = 0; k < 8; k++) changed[(i * 7919 + k * 104729) % changed.length] ^= 0xff;
        for (const data of [cut, changed]) {
          try {
            const file = readDeckFile('x', data);
            for (const source of build(file).sounds.values()) file.readSound(source);
          } catch (e) {
            expect(e).toBeInstanceOf(ImportError);
          }
        }
      }
    }
  });

  it('stop unpacking at the limit, whatever the file claims', () => {
    const zip = zipSync({ bomb: new Uint8Array(20_000_000) });
    expect(zip.length).toBeLessThan(50_000);
    expect(() => new Zip(zip).read('bomb', 1_000_000)).toThrow(/too big/);
    // A zstd frame that asks for 2 GB, and one that only says so little.
    expect(() => unzstd(new Uint8Array([0x28, 0xb5, 0x2f, 0xfd, 0, 21 << 3, 1, 0, 0]), 1000)).toThrow(/too big/);
    expect(() => unzstd(new Uint8Array([0x28, 0xb5, 0x2f, 0xfd, 0xa0, 0, 0, 0, 0xff]), 1000)).toThrow(/too big/);
    // A block of one byte repeated 100,000 times.
    const run = [0x28, 0xb5, 0x2f, 0xfd, 0, 10 << 3, ...[0, 8, 16].map((s) => (((100_000 << 3) | 0b011) >> s) & 0xff), 7];
    expect(unzstd(new Uint8Array(run), 100_000)).toHaveLength(100_000);
    expect(() => unzstd(new Uint8Array(run), 99_999)).toThrow(/too big/);
  });
});

describe('Sqlite', () => {
  it('reads what SQLite writes, over many pages of every size', () => {
    for (const pageSize of [512, 4096, 65536]) {
      const db = new Sqlite(sqlite(`
        CREATE TABLE t (id integer primary key, big integer, small integer, real real, s text, b blob, n);
        WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < 3000)
        INSERT INTO t SELECT i, 1700000000000 + i, -i, i / 2.0, 'ä' || i || substr(hex(zeroblob(i * 3)), 1, i * 3), x'00ff', NULL FROM c;
        CREATE TABLE w (a integer, b integer, s text, PRIMARY KEY (a, b)) WITHOUT ROWID;
        WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < 3000)
        INSERT INTO w SELECT i / 10, i % 10, substr(hex(zeroblob(400)), 1, i % 700) FROM c;`, pageSize));
      const rows = db.rows('t');
      expect(rows).toHaveLength(3000);
      rows.forEach((row, k) => {
        const i = k + 1;
        const same =
          row[0] === i && row[1] === 1700000000000 + i && row[2] === -i && row[3] === i / 2 &&
          row[4] === `ä${i}${'0'.repeat(i * 3)}` && (row[5] as Uint8Array)[1] === 255 && row[6] === null;
        if (!same) throw new Error(`row ${i} with pages of ${pageSize}`);
      });
      const keys = db.rows('w').map(([a, b]) => Number(a) * 10 + Number(b));
      expect(keys).toEqual(Array.from({ length: 3000 }, (_, i) => i + 1));
      expect(db.rows('w').every(([a, b, s]) => String(s).length === (Number(a) * 10 + Number(b)) % 700)).toBe(true);
    }
  });
});

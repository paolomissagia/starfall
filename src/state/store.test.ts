import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { GameResult } from '../game/engine';
import { LEGACY_KEY, MIGRATION_KEY, serializeDeck } from './persistence';
import { defaultSettings, type Deck } from './types';

// In-memory stand-ins for AsyncStorage (legacy value, migration progress) and the per-deck records.
const kv = new Map<string, string>();
const records = new Map<string, string>();
const fail = {
  list: false,
  write: false,
  legacyRead: false,
  unreadable: 0,
  writeIds: new Set<string>(),
  // Simulates a full localStorage: a deck can't be written while the legacy value still holds it.
  quota: false,
  // Whether records share space with the legacy value (true on web, false on native).
  shares: false,
  delete: false,
  kvWrite: false,
};

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => {
      if (fail.legacyRead && k === LEGACY_KEY) throw new Error('Row too big to fit into CursorWindow');
      return kv.get(k) ?? null;
    },
    setItem: async (k: string, v: string) => {
      if (fail.kvWrite) throw new Error('QuotaExceededError');
      kv.set(k, v);
    },
    removeItem: async (k: string) => void kv.delete(k),
  },
}));

vi.mock('./deckStorage', () => ({
  listDeckRecords: async () => {
    if (fail.list) throw new Error('no access');
    return { texts: [...records.values()], ids: [...records.keys()], unreadable: fail.unreadable };
  },
  readDeckRecord: async (id: string) => (fail.shares ? (records.get(id) ?? null) : null),
  writeDeckRecord: async (id: string, text: string) => {
    if (fail.write || fail.writeIds.has(id)) throw new Error('disk full');
    if (fail.quota && (kv.get(LEGACY_KEY) ?? '').includes(`"${id}"`)) throw new Error('QuotaExceededError');
    records.set(id, text);
  },
  deleteDeckRecord: async (id: string) => {
    if (fail.delete) throw new Error('busy');
    records.delete(id);
  },
  get SHARES_SPACE_WITH_LEGACY() {
    return fail.shares;
  },
}));

function deck(id: string, createdAt = 1): Deck {
  return { id, name: id, cards: [{ front: 'a', back: 'b' }], createdAt, best: 0, settings: defaultSettings() };
}

function runResult(score: number, withLives = true): GameResult {
  return { score, level: 1, correct: 1, attempts: 1, bestStreak: 1, durationSec: 5, withLives, missed: [] };
}

async function freshStore() {
  vi.resetModules();
  return import('./store');
}

const ids = (s: Awaited<ReturnType<typeof freshStore>>) => s.getState().decks.map((d) => d.id);
const migrationComplete = () => JSON.parse(kv.get(MIGRATION_KEY) ?? '{}').completedAt != null;
const legacyIds = () => (JSON.parse(kv.get(LEGACY_KEY) ?? '[]') as Deck[]).map((d) => d.id);

beforeEach(() => {
  kv.clear();
  records.clear();
  Object.assign(fail, {
    list: false,
    write: false,
    legacyRead: false,
    unreadable: 0,
    writeIds: new Set(),
    quota: false,
    shares: false,
    delete: false,
    kvWrite: false,
  });
});

describe('store persistence', () => {
  it('saves each deck as its own record and loads them back newest first', async () => {
    let s = await freshStore();
    await s.loadDecks();
    s.addDeck('one', [{ front: 'a', back: 'b' }]);
    await new Promise((r) => setTimeout(r, 2));
    s.addDeck('two', [{ front: 'c', back: 'd' }]);
    await s.flushWrites();
    expect(records.size).toBe(2);

    s = await freshStore();
    await s.loadDecks();
    expect(s.getState().decks.map((d) => d.name)).toEqual(['two', 'one']);
    expect(s.getState().loadFailed).toBe(false);
  });

  it('keeps the last write when a deck is saved several times quickly', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const d = s.addDeck('deck', [{ front: 'a', back: 'b' }]);
    for (let best = 1; best <= 5; best++) s.updateDeck(d.id, { best });
    await s.flushWrites();
    expect(JSON.parse(records.get(d.id)!).deck.best).toBe(5);
  });

  it('flags corrupt or unreadable records and leaves them in place', async () => {
    records.set('good', serializeDeck(deck('good')));
    records.set('bad', '{not json');
    let s = await freshStore();
    await s.loadDecks();
    expect(ids(s)).toEqual(['good']);
    expect(s.getState().loadFailed).toBe(true);
    expect(records.get('bad')).toBe('{not json');

    records.delete('bad');
    fail.unreadable = 1;
    s = await freshStore();
    await s.loadDecks();
    expect(s.getState().loadFailed).toBe(true);
  });

  it('flags a failed listing instead of silently starting empty, and does not migrate', async () => {
    const legacy = JSON.stringify([deck('a')]);
    kv.set(LEGACY_KEY, legacy);
    records.set('a', serializeDeck({ ...deck('a'), name: 'newer' }));
    fail.list = true;
    const s = await freshStore();
    await s.loadDecks();
    expect(s.getState().loaded).toBe(true);
    expect(s.getState().loadFailed).toBe(true);
    expect(JSON.parse(records.get('a')!).deck.name).toBe('newer');
    expect(kv.get(LEGACY_KEY)).toBe(legacy);
  });

  it('keeps reporting a failed save until that deck saves, even if others succeed', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const a = s.addDeck('a', [{ front: 'a', back: 'b' }]);
    const b = s.addDeck('b', [{ front: 'a', back: 'b' }]);
    await s.flushWrites();
    fail.writeIds.add(a.id);
    s.updateDeck(a.id, { name: 'a2' });
    await s.flushWrites();
    expect(s.getState().saveFailed).toBe(true);
    s.updateDeck(b.id, { name: 'b2' });
    await s.flushWrites();
    expect(s.getState().saveFailed).toBe(true);
    fail.writeIds.clear();
    s.updateDeck(a.id, { name: 'a3' });
    await s.flushWrites();
    expect(s.getState().saveFailed).toBe(false);
  });

  it('clears the warning for a deck deleted while its failing save was queued', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const a = s.addDeck('a', [{ front: 'a', back: 'b' }]);
    await s.flushWrites();
    fail.writeIds.add(a.id);
    s.updateDeck(a.id, { best: 10 });
    s.deleteDeck(a.id);
    await s.flushWrites();
    expect(s.getState().saveFailed).toBe(false);
  });

  it('finishes a delete that failed on the next launch instead of bringing the deck back', async () => {
    let s = await freshStore();
    await s.loadDecks();
    const a = s.addDeck('a', [{ front: 'a', back: 'b' }]);
    s.addDeck('b', [{ front: 'a', back: 'b' }]);
    await s.flushWrites();
    fail.delete = true;
    s.deleteDeck(a.id);
    await s.flushWrites();
    expect(records.has(a.id)).toBe(true);
    expect(s.getState().saveFailed).toBe(false); // Recorded; it will be finished.

    fail.delete = false;
    s = await freshStore();
    await s.loadDecks();
    expect(s.getState().decks.map((d) => d.name)).toEqual(['b']);
    expect(records.has(a.id)).toBe(false);
  });

  it('keeps a deleted deck gone even after a launch where nothing could be listed', async () => {
    let s = await freshStore();
    await s.loadDecks();
    const a = s.addDeck('a', [{ front: 'a', back: 'b' }]);
    await s.flushWrites();
    fail.delete = true;
    s.deleteDeck(a.id);
    await s.flushWrites();

    fail.list = true; // A launch where the records can't be listed.
    s = await freshStore();
    await s.loadDecks();
    fail.list = false;
    fail.delete = false;
    s = await freshStore();
    await s.loadDecks();
    expect(ids(s)).toEqual([]);
    expect(records.has(a.id)).toBe(false);
  });

  it('keeps unreadable legacy entries on web after migration completes', async () => {
    fail.shares = true;
    kv.set(LEGACY_KEY, JSON.stringify([deck('a'), { id: 'broken' }]));
    let s = await freshStore();
    await s.loadDecks();
    s = await freshStore();
    await s.loadDecks();
    const b = s.addDeck('b', [{ front: 'a', back: 'b' }]);
    s.deleteDeck(b.id);
    s.deleteDeck('a');
    await s.flushWrites();
    expect(JSON.parse(kv.get(LEGACY_KEY)!)).toEqual([{ id: 'broken' }]);
  });

  it('warns when not even the delete could be recorded', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const a = s.addDeck('a', [{ front: 'a', back: 'b' }]);
    await s.flushWrites();
    fail.kvWrite = true;
    fail.delete = true;
    s.deleteDeck(a.id);
    await s.flushWrites();
    expect(s.getState().saveFailed).toBe(true);
  });

  it('does not bring back a copied legacy deck once deleted, even if progress was never saved', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('a'), deck('b')]));
    records.set('a', serializeDeck(deck('a'))); // Copied on a launch whose progress write was lost.
    let s = await freshStore();
    await s.loadDecks();
    s.deleteDeck('a');
    await s.flushWrites();
    // An older APK's built-in code changes the old value, so migration looks at it again.
    kv.set(LEGACY_KEY, JSON.stringify([deck('new'), deck('a'), deck('b')]));
    s = await freshStore();
    await s.loadDecks();
    expect(ids(s).sort()).toEqual(['b', 'new']);
  });

  it('deletes a deck record', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const d = s.addDeck('deck', [{ front: 'a', back: 'b' }]);
    s.deleteDeck(d.id);
    await s.flushWrites();
    expect(records.size).toBe(0);
    expect(s.getState().decks).toHaveLength(0);
  });

  it('only records a new best for non-practice runs', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const d = s.addDeck('deck', [{ front: 'a', back: 'b' }]);
    const result = runResult(500);
    s.finishRun({ deckId: d.id, practice: true, cards: d.cards, result });
    expect(s.getState().decks[0].best).toBe(0);
    s.finishRun({ deckId: d.id, practice: false, cards: d.cards, result });
    expect(s.getState().decks[0].best).toBe(500);
    expect(s.getState().lastRun?.newBest).toBe(true);
  });

  it('never sets or replaces the best score with a run without lives', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const d = s.addDeck('deck', [{ front: 'a', back: 'b' }]);
    const run = { deckId: d.id, practice: false, cards: d.cards };
    s.finishRun({ ...run, result: runResult(500, false) });
    expect(s.getState().decks[0].best).toBe(0);
    expect(s.getState().lastRun).toMatchObject({ newBest: false, result: { score: 500 } });

    s.finishRun({ ...run, result: runResult(100) });
    s.finishRun({ ...run, result: runResult(900, false) });
    expect(s.getState().decks[0].best).toBe(100);
    expect(s.getState().lastRun?.newBest).toBe(false);
  });

  it('loads a deck saved before the lives setting existed with lives on, keeping its other settings', async () => {
    const old = { ...deck('old'), best: 42, settings: { answerWith: 'mixed', startLevel: 3, lenient: false } };
    records.set('old', JSON.stringify({ v: 1, deck: old }));
    const s = await freshStore();
    await s.loadDecks();
    expect(s.getState().loadFailed).toBe(false);
    expect(s.getState().decks).toEqual([{ ...old, settings: { ...old.settings, withLives: true } }]);
  });

  it('remembers that a deck is played without lives', async () => {
    let s = await freshStore();
    await s.loadDecks();
    const d = s.addDeck('deck', [{ front: 'a', back: 'b' }]);
    expect(d.settings.withLives).toBe(true);
    s.updateDeck(d.id, { settings: { ...d.settings, withLives: false } });
    await s.flushWrites();
    s = await freshStore();
    await s.loadDecks();
    expect(s.getState().decks[0].settings.withLives).toBe(false);
  });

  it('plays a sample without saving it, and saves a copy only when asked', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const sample = s.getState().samples[0];
    s.updateDeck(sample.id, { settings: { ...sample.settings, startLevel: 3 } });
    const result = runResult(300);
    s.finishRun({ deckId: sample.id, practice: false, cards: sample.cards, result });
    await s.flushWrites();
    expect(s.findDeck(s.getState(), sample.id)?.best).toBe(300);
    expect(s.getState().decks).toHaveLength(0);
    expect(records.size).toBe(0);

    const saved = s.saveSample(sample.id)!;
    await s.flushWrites();
    expect(saved.id).not.toBe(sample.id);
    expect(saved.best).toBe(300);
    expect(saved.settings.startLevel).toBe(3);
    expect(ids(s)).toEqual([saved.id]);
    expect(records.has(saved.id)).toBe(true);
  });
});

describe.each([
  ['native', false],
  ['web', true],
])('legacy migration (%s)', (_platform, shares) => {
  beforeEach(() => {
    fail.shares = shares;
  });

  it('copies every legacy deck into its own record and then ignores the old value', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('a', 2), { id: 'old', name: 'Old', cards: [{ front: 'x', back: 'y' }] }]));
    let s = await freshStore();
    await s.loadDecks();
    expect(ids(s)).toEqual(['a', 'old']);
    expect(s.getState().decks[1].settings).toEqual(defaultSettings());
    expect([...records.keys()].sort()).toEqual(['a', 'old']);
    expect(migrationComplete()).toBe(true);
    // Native keeps the old value for older built-in code; web frees the space.
    expect(kv.has(LEGACY_KEY)).toBe(!shares);

    s.deleteDeck('a');
    await s.flushWrites();
    s = await freshStore();
    await s.loadDecks();
    expect(ids(s)).toEqual(['old']);
  });

  it('retries a deck that could not be copied, and never brings back one deleted meanwhile', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('a'), deck('b'), deck('c')]));
    fail.writeIds = new Set(['b', 'c']);
    let s = await freshStore();
    await s.loadDecks();
    expect(ids(s).sort()).toEqual(['a', 'b', 'c']);
    expect(s.getState().saveFailed).toBe(false); // Still safe in the old value.
    expect(legacyIds()).toEqual(shares ? ['b', 'c'] : ['a', 'b', 'c']);

    s.deleteDeck('b'); // Deleted before it was ever copied.
    s.deleteDeck('a'); // Deleted after it was copied.
    await s.flushWrites();
    fail.writeIds.clear();
    s = await freshStore();
    await s.loadDecks();
    expect(ids(s)).toEqual(['c']);
    expect(records.has('c')).toBe(true);
    expect(migrationComplete()).toBe(true);
  });

  it('finishes migrating a deck when a later save of it succeeds', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('a')]));
    fail.writeIds.add('a');
    let s = await freshStore();
    await s.loadDecks();
    fail.writeIds.clear();
    s.updateDeck('a', { name: 'renamed' });
    await s.flushWrites();
    expect(migrationComplete()).toBe(true);
    s = await freshStore();
    await s.loadDecks();
    expect(s.getState().decks.map((d) => d.name)).toEqual(['renamed']);
  });

  it('never overwrites an unreadable record from the old value', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('a', 1), deck('b', 2)]));
    records.set('a', JSON.stringify({ v: 2, deck: { id: 'a', future: true } }));
    const s = await freshStore();
    await s.loadDecks();
    expect(JSON.parse(records.get('a')!).v).toBe(2);
    expect(ids(s)).toEqual(['b']);
    expect(s.getState().loadFailed).toBe(true);
    expect(legacyIds()).toContain('a'); // Its old copy is kept: it may be the only readable one.
    expect(migrationComplete()).toBe(false); // ...and looked at again next launch.
  });

  it('copies decks that older built-in code added after migration completed', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('a')]));
    let s = await freshStore();
    await s.loadDecks();
    s.deleteDeck('a');
    await s.flushWrites();
    expect(migrationComplete()).toBe(true);

    // Fallback to an older APK's built-in code: it reads the old value, adds a deck and saves it.
    const old = JSON.parse(kv.get(LEGACY_KEY) ?? '[]') as Deck[];
    kv.set(LEGACY_KEY, JSON.stringify([deck('fromOldCode', 5), ...old]));
    s = await freshStore();
    await s.loadDecks();
    expect(ids(s)).toEqual(['fromOldCode']); // The deleted deck stays deleted.
    expect(records.has('fromOldCode')).toBe(true);
  });

  it('keeps entries that are not readable decks without blocking the others', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('a'), { id: 'broken' }]));
    let s = await freshStore();
    await s.loadDecks();
    expect(ids(s)).toEqual(['a']);
    expect(s.getState().loadFailed).toBe(true);
    expect(JSON.parse(kv.get(LEGACY_KEY)!)).toContainEqual({ id: 'broken' });

    // The warning is not repeated once migration is complete.
    s = await freshStore();
    await s.loadDecks();
    expect(s.getState().loadFailed).toBe(false);
  });

  it('never overwrites an old value it could not read', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('a')]));
    fail.legacyRead = true;
    const s = await freshStore();
    await s.loadDecks();
    expect(s.getState().loadFailed).toBe(true);
    s.addDeck('new', [{ front: 'a', back: 'b' }]);
    await s.flushWrites();
    expect(kv.get(LEGACY_KEY)).toBe(JSON.stringify([deck('a')]));
    expect(kv.has(MIGRATION_KEY)).toBe(false);
  });
});

describe('legacy migration on web with little space', () => {
  beforeEach(() => {
    fail.shares = true;
    fail.quota = true;
  });

  it('frees the old copy first when there is no room for two', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('big')]));
    const s = await freshStore();
    await s.loadDecks();
    expect(records.has('big')).toBe(true);
    expect(kv.has(LEGACY_KEY)).toBe(false);
    expect(s.getState().loadFailed).toBe(false);
  });

  it('can save a later change to a deck that could not be copied at launch', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('big')]));
    fail.writeIds.add('big');
    const s = await freshStore();
    await s.loadDecks();
    expect(records.has('big')).toBe(false);
    expect(legacyIds()).toEqual(['big']);
    fail.writeIds.clear();
    s.updateDeck('big', { best: 99 });
    await s.flushWrites();
    expect(JSON.parse(records.get('big')!).deck.best).toBe(99);
    expect(s.getState().saveFailed).toBe(false);
  });

  it('puts the old copy back if the retry fails, and warns only if that fails too', async () => {
    kv.set(LEGACY_KEY, JSON.stringify([deck('big')]));
    fail.writeIds.add('big');
    let s = await freshStore();
    await s.loadDecks();
    expect(legacyIds()).toEqual(['big']);
    expect(s.getState().saveFailed).toBe(false);

    // The old copy is freed, the retry fails and it can't be written back: only memory holds it.
    fail.kvWrite = true;
    s = await freshStore();
    await s.loadDecks();
    expect(ids(s)).toEqual(['big']);
    expect(s.getState().saveFailed).toBe(true);
  });
});

describe('review progress', () => {
  const two = [
    { front: 'a', back: 'b' },
    { front: 'c', back: 'd' },
  ];

  it('is saved per card and side, and survives a reload', async () => {
    let s = await freshStore();
    await s.loadDecks();
    const { id } = s.addDeck('deck', two);
    s.recordReview(id, 1, 'back', true);
    s.recordReview(id, 1, 'front', false);
    await s.flushWrites();
    const before = s.getState().decks[0].cards;
    expect(before[0].srs).toBeUndefined();
    expect(before[1].srs?.back?.log).toHaveLength(1);

    s = await freshStore();
    await s.loadDecks();
    expect(s.getState().decks[0].cards).toEqual(before);
  });

  it('drops damaged progress but keeps the card', async () => {
    const d = deck('x');
    records.set('x', JSON.stringify({ v: 1, deck: { ...d, cards: [{ ...d.cards[0], srs: { back: { due: 'x' } } }] } }));
    const s = await freshStore();
    await s.loadDecks();
    expect(s.getState().decks[0].cards).toEqual([{ front: 'a', back: 'b' }]);
    expect(s.getState().loadFailed).toBe(false);
  });

  it("isn't lost when another tab that loaded earlier saves the deck", async () => {
    fail.shares = true;
    const first = await freshStore();
    await first.loadDecks();
    const { id } = first.addDeck('deck', two);
    await first.flushWrites();
    const stale = await freshStore();
    await stale.loadDecks();

    first.recordReview(id, 0, 'back', true);
    await first.flushWrites();
    stale.updateDeck(id, { best: 50 });
    stale.recordReview(id, 1, 'back', true);
    await stale.flushWrites();

    const s = await freshStore();
    await s.loadDecks();
    const [saved] = s.getState().decks;
    expect(saved.best).toBe(50);
    expect(saved.cards.map((c) => c.srs?.back?.log.length)).toEqual([1, 1]);
  });

  it('never changes the best score', async () => {
    const s = await freshStore();
    await s.loadDecks();
    const { id } = s.addDeck('deck', two);
    s.finishRun({ deckId: id, practice: false, review: true, cards: two, answerWith: 'back', result: runResult(900, false) });
    expect(s.getState().decks[0].best).toBe(0);
  });
});

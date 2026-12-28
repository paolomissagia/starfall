import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildImport, type DeckFile, type ImportedDeck } from '../core/import';
import type { GameResult } from '../game/engine';
import { BESTS_KEY, parseAppSettings, parseBests, SETTINGS_KEY } from './persistence';

// In-memory stand-in for AsyncStorage.
const kv = new Map<string, string>();
const fail = { read: false, write: false };

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => {
      if (fail.read) throw new Error('no access');
      return kv.get(k) ?? null;
    },
    setItem: async (k: string, v: string) => {
      if (fail.write) throw new Error('QuotaExceededError');
      kv.set(k, v);
    },
  },
}));

// In-memory stand-in for the imported decks.
const files = new Map<string, { deck: ImportedDeck; sounds: Record<string, Uint8Array> }>();
const failFiles = { list: false, save: false, delete: false };

vi.mock('./importFiles', () => ({
  listImports: async () => {
    if (failFiles.list) throw new Error('no access');
    return [...files].map(([folder, { deck }]) => ({ deck, folder }));
  },
  saveImport: async ({ deck, folder }: { deck: ImportedDeck; folder: string }, sounds: Iterable<{ name: string; data: Uint8Array }>) => {
    const saved = Object.fromEntries([...sounds].map(({ name, data }) => [name, data]));
    if (failFiles.save) throw new Error('disk full');
    files.set(folder, { deck, sounds: saved });
  },
  deleteImport: async (folder: string) => {
    if (failFiles.delete) throw new Error('no access');
    files.delete(folder);
  },
}));

const DECK = 'de-a1-it/animali';
const result = (score: number, cleared = false): GameResult => ({
  score,
  cleared,
  bestStreak: 0,
  durationSec: 1,
  total: 3,
  correct: 1,
  played: 3,
  livesLeft: 0,
  missed: [],
});

/** The store as after a fresh launch, with what's saved. */
async function launch() {
  vi.resetModules();
  const store = await import('./store');
  await store.loadSaved();
  return store;
}

beforeEach(() => {
  kv.clear();
  fail.read = false;
  fail.write = false;
  files.clear();
  Object.assign(failFiles, { list: false, save: false, delete: false });
  vi.useRealTimers();
});

describe('imported decks', () => {
  const ID = 'anki-123';
  const file = (...topics: string[]): DeckFile => ({
    name: 'Tedesco',
    key: ID,
    cards: topics.map((t) => ({ path: ['Tedesco', t], front: { text: `${t} it` }, back: { text: `${t} de`, sound: `${t}.mp3` } })),
    skipped: 0,
    readSound: (name) => {
      if (name === 'bad.mp3') throw new Error('damaged');
      return name === 'gone.mp3' ? undefined : new Uint8Array([1]);
    },
  });
  const add = async (store: Awaited<ReturnType<typeof launch>>, deck: DeckFile) =>
    store.addImport(buildImport(deck, { id: ID, swapped: false }), deck);

  it('are there after a restart, as topics and a whole level', async () => {
    const store = await launch();
    await add(store, file('a', 'b'));
    for (const { imports, decks } of [store.getState(), (await launch()).getState()]) {
      expect(imports).toMatchObject([{ id: ID, name: 'Tedesco', main: { id: `${ID}/all`, whole: true } }]);
      expect(decks.filter((d) => d.id.startsWith(ID)).map((d) => [d.id, d.cards.length])).toEqual([
        [`${ID}/all`, 2],
        [`${ID}/1`, 1],
        [`${ID}/2`, 1],
      ]);
      expect(decks.at(-1)!.cards[0]).toEqual({ id: `${ID}/2/1`, front: 'b it', back: 'b de', sound: '1.mp3' });
    }
  });

  it('are kept when some of their sounds are missing or damaged', async () => {
    const store = await launch();
    await add(store, file('bad', 'gone', 'ok'));
    expect(Object.keys([...files.values()][0].sounds)).toEqual(['2.mp3']);
    expect(store.getState().imports[0].main.cards).toHaveLength(3);
  });

  it('replace the same deck, and forget its scores but no others', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const store = await launch();
    await add(store, file('a', 'b'));
    for (const deckId of [`${ID}/1`, DECK]) store.finishRun({ deckId, difficulty: 'medium', result: result(5), cardIds: [] });
    vi.setSystemTime(Date.now() + 1000);
    await add(store, file('c'));
    expect(files.size).toBe(1);
    expect(store.getState().imports).toMatchObject([{ topics: [], main: { id: `${ID}/all`, name: 'Tedesco' } }]);
    expect(Object.keys(store.getState().bests)).toEqual([`${DECK}/medium`]);
  });

  it('keep the older one when saving the newer fails', async () => {
    const store = await launch();
    await add(store, file('a', 'b'));
    failFiles.save = true;
    await expect(add(store, file('c'))).rejects.toThrow();
    expect(store.getState().imports[0].topics).toHaveLength(2);
    expect(files.size).toBe(1);
  });

  it('use the newer one when the older could not be deleted, and clear it at the next launch', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const store = await launch();
    await add(store, file('a', 'b'));
    vi.setSystemTime(Date.now() + 1000);
    failFiles.delete = true;
    await add(store, file('c'));
    expect(files.size).toBe(2);
    failFiles.delete = false;
    expect((await launch()).getState().imports).toMatchObject([{ topics: [] }]);
    expect(files.size).toBe(1);
  });

  it('can be deleted, with their scores', async () => {
    const store = await launch();
    await add(store, file('a', 'b'));
    store.finishRun({ deckId: `${ID}/all`, difficulty: 'medium', result: result(5), cardIds: [] });
    await store.removeImport(store.getState().imports[0]);
    expect(store.getState()).toMatchObject({ imports: [], bests: {} });
    expect(files.size).toBe(0);
  });

  it('never keep the app from opening', async () => {
    failFiles.list = true;
    const { loaded, importsFailed, decks } = (await launch()).getState();
    expect({ loaded, importsFailed }).toEqual({ loaded: true, importsFailed: true });
    expect(decks.length).toBeGreaterThan(10);
  });
});

describe('best runs', () => {
  it('only go up, and are there after a restart', async () => {
    const store = await launch();
    const run = (score: number, cleared?: boolean) => store.finishRun({ deckId: DECK, difficulty: 'medium', result: result(score, cleared), cardIds: [] });
    run(500);
    expect(store.getState().lastRun?.previousBest).toBeUndefined();
    run(300);
    expect(store.getState().lastRun?.previousBest).toBe(500);
    run(900);
    expect(store.getState().bests[`${DECK}/medium`]).toEqual({ score: 900, cleared: false });
    await store.flushWrites();
    expect((await launch()).getState().bests).toEqual({ [`${DECK}/medium`]: { score: 900, cleared: false } });
  });

  it('remember that a deck was finished, also by a run with fewer points', async () => {
    const store = await launch();
    store.finishRun({ deckId: DECK, difficulty: 'medium', result: result(900), cardIds: [] });
    store.finishRun({ deckId: DECK, difficulty: 'medium', result: result(100, true), cardIds: [] });
    store.finishRun({ deckId: DECK, difficulty: 'medium', result: result(950), cardIds: [] });
    expect(store.getState().bests[`${DECK}/medium`]).toEqual({ score: 950, cleared: true });
  });

  it('are kept apart for each difficulty, which is remembered', async () => {
    const store = await launch();
    store.finishRun({ deckId: DECK, difficulty: 'easy', result: result(900), cardIds: [] });
    store.finishRun({ deckId: DECK, difficulty: 'hard', result: result(400), cardIds: [] });
    expect(store.getState().lastRun?.previousBest).toBeUndefined();
    expect(store.findBest(store.getState(), DECK)).toBeUndefined();
    store.updateSettings({ difficulty: 'hard' });
    await store.flushWrites();
    const next = await launch();
    expect(next.findBest(next.getState(), DECK)?.score).toBe(400);
  });

  it('can be reset, which keeps the settings', async () => {
    const store = await launch();
    store.updateSettings({ sound: false });
    store.finishRun({ deckId: DECK, difficulty: 'medium', result: result(900), cardIds: [] });
    store.resetBests();
    await store.flushWrites();
    expect((await launch()).getState()).toMatchObject({ bests: {}, settings: { sound: false } });
  });
});

describe('storage problems', () => {
  it('writes nothing when saved data could not be read', async () => {
    kv.set(BESTS_KEY, '{"a":{"score":5}}');
    fail.read = true;
    const store = await launch();
    expect(store.getState()).toMatchObject({ loaded: true, loadFailed: true });
    store.finishRun({ deckId: DECK, difficulty: 'medium', result: result(1), cardIds: [] });
    store.updateSettings({ sound: false });
    await store.flushWrites();
    expect([...kv]).toEqual([[BESTS_KEY, '{"a":{"score":5}}']]);
  });

  it('reports a failed save and tries it again after the next one that works', async () => {
    const store = await launch();
    fail.write = true;
    store.finishRun({ deckId: DECK, difficulty: 'medium', result: result(7), cardIds: [] });
    await store.flushWrites();
    expect(store.getState().saveFailed).toBe(true);
    fail.write = false;
    store.updateSettings({ sound: false });
    await store.flushWrites();
    expect(store.getState().saveFailed).toBe(false);
    expect(parseBests(kv.get(BESTS_KEY)!)[`${DECK}/medium`].score).toBe(7);
    expect(kv.has(SETTINGS_KEY)).toBe(true);
  });

  it('survives damaged data', () => {
    for (const text of [null, '', '{', '[]', '7']) {
      expect(parseBests(text)).toEqual({});
      expect(parseAppSettings(text)).toEqual({ sound: true, difficulty: 'medium' });
    }
    expect(parseBests('{"a":{"score":"5"},"b":{"score":3},"c":null}')).toEqual({ b: { score: 3, cleared: false } });
  });
});

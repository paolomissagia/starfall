import { beforeEach, describe, expect, it, vi } from 'vitest';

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
});

describe('best runs', () => {
  it('only go up, and are there after a restart', async () => {
    const store = await launch();
    const run = (score: number, cleared?: boolean) => store.finishRun({ deckId: DECK, result: result(score, cleared), cardIds: [] });
    run(500);
    expect(store.getState().lastRun?.previousBest).toBeUndefined();
    run(300);
    expect(store.getState().lastRun?.previousBest).toBe(500);
    run(900);
    expect(store.getState().bests[DECK]).toEqual({ score: 900, cleared: false });
    await store.flushWrites();
    expect((await launch()).getState().bests).toEqual({ [DECK]: { score: 900, cleared: false } });
  });

  it('remember that a deck was finished, also by a run with fewer points', async () => {
    const store = await launch();
    store.finishRun({ deckId: DECK, result: result(900), cardIds: [] });
    store.finishRun({ deckId: DECK, result: result(100, true), cardIds: [] });
    store.finishRun({ deckId: DECK, result: result(950), cardIds: [] });
    expect(store.getState().bests[DECK]).toEqual({ score: 950, cleared: true });
  });

  it('can be reset, which keeps the settings', async () => {
    const store = await launch();
    store.updateSettings({ sound: false });
    store.finishRun({ deckId: DECK, result: result(900), cardIds: [] });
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
    store.finishRun({ deckId: DECK, result: result(1), cardIds: [] });
    store.updateSettings({ sound: false });
    await store.flushWrites();
    expect([...kv]).toEqual([[BESTS_KEY, '{"a":{"score":5}}']]);
  });

  it('reports a failed save and tries it again after the next one that works', async () => {
    const store = await launch();
    fail.write = true;
    store.finishRun({ deckId: DECK, result: result(7), cardIds: [] });
    await store.flushWrites();
    expect(store.getState().saveFailed).toBe(true);
    fail.write = false;
    store.updateSettings({ sound: false });
    await store.flushWrites();
    expect(store.getState().saveFailed).toBe(false);
    expect(parseBests(kv.get(BESTS_KEY)!)[DECK].score).toBe(7);
    expect(kv.has(SETTINGS_KEY)).toBe(true);
  });

  it('survives damaged data', () => {
    for (const text of [null, '', '{', '[]', '7']) {
      expect(parseBests(text)).toEqual({});
      expect(parseAppSettings(text)).toEqual({ sound: true });
    }
    expect(parseBests('{"a":{"score":"5"},"b":{"score":3},"c":null}')).toEqual({ b: { score: 3, cleared: false } });
  });
});

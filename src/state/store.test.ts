import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildQueue } from '../core/review';
import { DAY_MS } from '../core/schedule';
import { DIRECTIONS_KEY, parseAppSettings, PROGRESS_PREFIX, SETTINGS_KEY } from './persistence';
import { DEFAULT_APP_SETTINGS } from './types';

// In-memory stand-in for AsyncStorage.
const kv = new Map<string, string>();
const fail = { read: false, write: false };

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => {
      if (fail.read) throw new Error('no access');
      return kv.get(k) ?? null;
    },
    getAllKeys: async () => [...kv.keys()],
    multiGet: async (keys: string[]) => {
      if (fail.read) throw new Error('no access');
      return keys.map((k) => [k, kv.get(k) ?? null]);
    },
    setItem: async (k: string, v: string) => {
      if (fail.write) throw new Error('QuotaExceededError');
      kv.set(k, v);
    },
    removeItem: async (k: string) => {
      kv.delete(k);
    },
    multiRemove: async (keys: string[]) => {
      if (fail.write) throw new Error('no access');
      for (const k of keys) kv.delete(k);
    },
  },
}));

const TOPIC = 'de-a1-it/animali';
const WHOLE = 'de-a1-it/all';
const CARD = `${TOPIC}/1`;
const NOW = new Date(2026, 5, 10, 12).getTime();

/** The app as after a restart: only what was saved is left. */
async function freshStore() {
  vi.resetModules();
  const store = await import('./store');
  await store.loadProgress();
  const deck = (id: string) => store.findDeck(store.getState(), id)!;
  return { ...store, deck, srs: (id: string, card = CARD) => deck(id).cards.find((c) => c.id === card)?.srs };
}

beforeEach(() => {
  kv.clear();
  Object.assign(fail, { read: false, write: false });
});

describe('store', () => {
  it('has every deck from the start and saves nothing until something changes', async () => {
    const s = await freshStore();
    await s.flushWrites();
    expect(s.getState().decks.length).toBeGreaterThan(0);
    expect(s.deck(TOPIC)).toMatchObject({ answerWith: 'back', levelName: 'German A1' });
    expect(kv.size).toBe(0);
  });

  it('keeps progress by card, without the card itself', async () => {
    const s = await freshStore();
    s.recordReview(CARD, 'back', true, NOW);
    await s.flushWrites();
    expect([...kv.keys()]).toEqual([PROGRESS_PREFIX + CARD]);
    expect(Object.keys(JSON.parse(kv.get(PROGRESS_PREFIX + CARD)!))).toEqual(['back']);

    const next = await freshStore();
    expect(next.srs(TOPIC)?.back?.log).toEqual([[NOW, 3]]);
    next.recordReview(CARD, 'front', false, NOW);
    expect(next.srs(TOPIC)?.back?.log).toHaveLength(1);
    expect(next.srs(TOPIC)?.front?.log).toEqual([[NOW, 1]]);
  });

  it('counts only the first result of a study day', async () => {
    const s = await freshStore();
    s.recordReview(CARD, 'back', true, NOW);
    const first = s.srs(TOPIC);
    s.recordReview(CARD, 'back', false, NOW + 60_000);
    expect(s.srs(TOPIC)).toBe(first);
    s.recordReview(CARD, 'back', false, NOW + DAY_MS);
    expect(s.srs(TOPIC)?.back?.log).toHaveLength(2);
  });

  it('shares progress between a topic and its whole level, and counts it once', async () => {
    const s = await freshStore();
    s.recordReview(CARD, 'back', true, NOW);
    expect(s.srs(WHOLE)).toBe(s.srs(TOPIC));
    expect(s.srs(WHOLE)).toBeDefined();
    const settings = s.planSettings(s.deck(WHOLE), NOW);
    expect(settings.used).toEqual({ fresh: 1, total: 1 });
    expect(buildQueue(s.deck(WHOLE).cards, settings, NOW)).toHaveLength(19);
  });

  it('gives each level its own daily limits', async () => {
    const s = await freshStore();
    s.recordReview(CARD, 'back', true, NOW);
    expect(s.planSettings({ ...s.deck(TOPIC), id: 'es-a1-it/animali' }, NOW).used).toEqual({ fresh: 0, total: 0 });
  });

  it('ignores progress of cards that no longer exist, and damaged progress', async () => {
    kv.set(`${PROGRESS_PREFIX}de-a1-it/animali/9999`, '{"back":{"log":[[1,3]]}}');
    kv.set(PROGRESS_PREFIX + CARD, '{oops');
    const s = await freshStore();
    expect(s.srs(TOPIC)).toBeUndefined();
    expect(s.getState().loadFailed).toBe(false);
    s.recordReview('de-a1-it/animali/9999', 'back', true, NOW);
    await s.flushWrites();
    expect(kv.size).toBe(2);
  });

  it("never overwrites progress or settings it couldn't read", async () => {
    kv.set(PROGRESS_PREFIX + CARD, 'saved');
    kv.set(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_APP_SETTINGS, newPerDay: 5 }));
    fail.read = true;
    const s = await freshStore();
    expect(s.getState()).toMatchObject({ loaded: true, loadFailed: true });
    s.recordReview(CARD, 'back', true, NOW);
    s.updateSettings({ sound: false });
    await s.flushWrites();
    expect(s.srs(TOPIC)).toBeDefined();
    expect(kv.get(PROGRESS_PREFIX + CARD)).toBe('saved');
    expect(JSON.parse(kv.get(SETTINGS_KEY)!).newPerDay).toBe(5);
  });

  it('reports a failed save and tries it again after the next one that works', async () => {
    const s = await freshStore();
    fail.write = true;
    s.recordReview(CARD, 'back', true, NOW);
    await s.flushWrites();
    expect(s.getState().saveFailed).toBe(true);
    fail.write = false;
    s.recordReview(`${TOPIC}/2`, 'back', true, NOW);
    await s.flushWrites();
    expect(s.getState().saveFailed).toBe(false);
    expect(kv.has(PROGRESS_PREFIX + CARD)).toBe(true);
  });

  it('saves the last of several quick changes', async () => {
    const s = await freshStore();
    for (const newPerDay of [1, 2, 3]) s.updateSettings({ newPerDay });
    await s.flushWrites();
    expect(JSON.parse(kv.get(SETTINGS_KEY)!).newPerDay).toBe(3);
    expect((await freshStore()).getState().settings.newPerDay).toBe(3);
  });

  it("remembers each deck's direction", async () => {
    const s = await freshStore();
    s.setDirection(TOPIC, 'mixed');
    await s.flushWrites();
    const next = await freshStore();
    expect(next.deck(TOPIC).answerWith).toBe('mixed');
    expect(next.deck(WHOLE).answerWith).toBe('back');
    kv.set(DIRECTIONS_KEY, JSON.stringify({ [TOPIC]: 'sideways' }));
    expect((await freshStore()).deck(TOPIC).answerWith).toBe('back');
  });

  it('repairs settings', () => {
    expect(parseAppSettings('{oops')).toEqual(DEFAULT_APP_SETTINGS);
    expect(parseAppSettings('{"newPerDay":-5,"reviewsPerDay":"x","sound":false}')).toEqual({
      ...DEFAULT_APP_SETTINGS,
      newPerDay: 0,
      sound: false,
    });
  });

  it('resets progress for good, keeping settings and directions', async () => {
    const s = await freshStore();
    s.recordReview(CARD, 'back', true, NOW);
    s.setDirection(TOPIC, 'mixed');
    s.updateSettings({ newPerDay: 15 });
    s.rememberDeck(TOPIC);
    await s.flushWrites();
    // One review that couldn't be saved and is waiting to be tried again.
    fail.write = true;
    s.recordReview(`${TOPIC}/2`, 'back', true, NOW);
    await s.flushWrites();
    fail.write = false;

    expect(await s.resetProgress()).toBe(true);
    expect(s.getState()).toMatchObject({ lastDeckId: null, saveFailed: false });
    expect(s.planSettings(s.deck(TOPIC), NOW).used).toEqual({ fresh: 0, total: 0 });
    s.updateSettings({ ignoreCase: true });
    await s.flushWrites();
    expect([...kv.keys()].sort()).toEqual([DIRECTIONS_KEY, SETTINGS_KEY].sort());

    const next = await freshStore();
    for (const id of [TOPIC, WHOLE]) expect(next.deck(id).cards.every((c) => !c.srs)).toBe(true);
    expect(next.deck(TOPIC).answerWith).toBe('mixed');
    expect(next.getState()).toMatchObject({ lastDeckId: null, settings: { newPerDay: 15, ignoreCase: true } });
  });

  it("keeps progress when it can't be deleted", async () => {
    const s = await freshStore();
    s.recordReview(CARD, 'back', true, NOW);
    await s.flushWrites();
    fail.write = true;
    expect(await s.resetProgress()).toBe(false);
    expect(s.srs(TOPIC)).toBeDefined();
    expect(kv.has(PROGRESS_PREFIX + CARD)).toBe(true);
  });
});

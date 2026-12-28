import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { BuiltImport, DeckFile } from '../core/import';
import { DECKS, decksOf, importedLevel, type Level, type LibraryDeck } from '../core/library';
import type { Difficulty, GameResult } from '../game/engine';
import { deleteImport, listImports, saveImport, type StoredImport } from './importFiles';
import { bestKey, BESTS_KEY, parseAppSettings, parseBests, SETTINGS_KEY } from './persistence';
import { DEFAULT_APP_SETTINGS, type AppSettings, type Best } from './types';

/**
 * A tiny app-wide store: the decks, the player's best run of each, and the settings. The last run
 * only lives in memory, to hand data between screens.
 */

export interface LastRun {
  deckId: string;
  difficulty: Difficulty;
  result: GameResult;
  /** The cards in the order they fell: a missed card's `cardIndex` is its place here. */
  cardIds: string[];
  /** The best score at this difficulty before this run, or undefined if it was the first. */
  previousBest?: number;
}

interface State {
  loaded: boolean;
  /** The app's own decks, then those of the imported levels. */
  decks: LibraryDeck[];
  /** What the player imported, by name. */
  imports: Level[];
  /** By `bestKey`. */
  bests: Record<string, Best>;
  settings: AppSettings;
  lastRun: LastRun | null;
  saveFailed: boolean;
  /** Saved data couldn't be read. Nothing is written this session, so as not to overwrite it. */
  loadFailed: boolean;
  /** The imported decks couldn't be read, so they aren't shown. */
  importsFailed: boolean;
}

let state: State = {
  loaded: false,
  decks: DECKS,
  imports: [],
  bests: {},
  settings: DEFAULT_APP_SETTINGS,
  lastRun: null,
  saveFailed: false,
  loadFailed: false,
  importsFailed: false,
};
const listeners = new Set<() => void>();

function set(patch: Partial<State>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state), () => select(state));
}

/** The player's best run of a deck at the chosen difficulty. */
export function findBest(s: State, deckId: string): Best | undefined {
  return s.bests[bestKey(deckId, s.settings.difficulty)];
}

export function getState(): State {
  return state;
}

export function findDeck(s: State, id: string | undefined): LibraryDeck | undefined {
  return s.decks.find((d) => d.id === id);
}

/** Takes in the imported decks there are now. */
function withImports(imports: Level[]): Pick<State, 'imports' | 'decks'> {
  const sorted = [...imports].sort((a, b) => a.name.localeCompare(b.name));
  return { imports: sorted, decks: [...DECKS, ...decksOf(sorted)] };
}

let loading: Promise<void> | null = null;

export function loadSaved(): Promise<void> {
  loading ??= (async () => {
    try {
      const settings = parseAppSettings(await AsyncStorage.getItem(SETTINGS_KEY));
      const bests = parseBests(await AsyncStorage.getItem(BESTS_KEY));
      set({ settings, bests });
    } catch {
      set({ loadFailed: true });
    }
    await loadImports();
    set({ loaded: true });
  })();
  return loading;
}

async function loadImports(): Promise<void> {
  try {
    const newest = new Map<string, StoredImport>();
    const replaced: string[] = [];
    // If the app was closed between saving a deck and deleting the one it replaces, both are there.
    for (const stored of (await listImports()).sort((a, b) => Number(a.folder) - Number(b.folder))) {
      const older = newest.get(stored.deck.id);
      if (older) replaced.push(older.folder);
      newest.set(stored.deck.id, stored);
    }
    set(withImports([...newest.values()].map(({ deck, folder }) => importedLevel(deck, folder))));
    for (const folder of replaced) await deleteImport(folder);
  } catch {
    set({ importsFailed: true });
  }
}

// ---------------------------------------------------------------- saving

/** The newest text of each key that isn't written yet. */
const waiting = new Map<string, string>();
/** Writes for the same key run in order, so an older save never lands after a newer one. */
const writing = new Map<string, Promise<void>>();
/** What couldn't be written. Tried again after the next write that works. */
const failed = new Map<string, string>();

function save(key: string, value: unknown): void {
  if (state.loadFailed) return;
  queue(key, JSON.stringify(value));
}

function queue(key: string, text: string): void {
  waiting.set(key, text);
  if (!writing.has(key)) writing.set(key, write(key));
}

async function write(key: string): Promise<void> {
  let saved = false;
  for (let text = waiting.get(key); text !== undefined; text = waiting.get(key)) {
    waiting.delete(key);
    try {
      await AsyncStorage.setItem(key, text);
      failed.delete(key);
      saved = true;
    } catch {
      failed.set(key, text);
      saved = false;
    }
  }
  writing.delete(key);
  if (saved) for (const [k, text] of failed) if (!writing.has(k)) queue(k, text);
  const saveFailed = failed.size > 0;
  if (state.saveFailed !== saveFailed) set({ saveFailed });
}

/** Resolves once every queued write has finished. */
export async function flushWrites(): Promise<void> {
  while (writing.size > 0) await Promise.all([...writing.values()]);
}

// ---------------------------------------------------------------- changes

/** Changes settings that apply to every deck. */
export function updateSettings(patch: Partial<AppSettings>): void {
  set({ settings: { ...state.settings, ...patch } });
  save(SETTINGS_KEY, state.settings);
}

/** Keeps a finished run for the results, and its score if it's the deck's best at that difficulty. */
export function finishRun({ deckId, difficulty, result, cardIds }: Omit<LastRun, 'previousBest'>): void {
  const key = bestKey(deckId, difficulty);
  const best = state.bests[key] as Best | undefined;
  const score = Math.max(result.score, best?.score ?? 0);
  const cleared = result.cleared || (best?.cleared ?? false);
  set({ lastRun: { deckId, difficulty, result, cardIds, previousBest: best?.score } });
  if (score === best?.score && cleared === best.cleared) return;
  set({ bests: { ...state.bests, [key]: { score, cleared } } });
  save(BESTS_KEY, state.bests);
}

/** Saves an imported deck, in place of the one with the same id if there is one. */
export async function addImport({ deck, sounds }: BuiltImport, file: DeckFile): Promise<void> {
  const older = state.imports.find((l) => l.id === deck.id);
  const folder = String(Date.now());
  await saveImport({ deck, folder }, unpackSounds(sounds, file));
  // Different words, so the old scores mean nothing.
  forgetLevel(deck.id);
  set(withImports([...state.imports.filter((l) => l.id !== deck.id), importedLevel(deck, folder)]));
  // If this fails, the next launch does it.
  if (older) await deleteImport(older.main.folder!).catch(() => {});
}

function* unpackSounds(sounds: BuiltImport['sounds'], file: DeckFile): Iterable<{ name: string; data: Uint8Array }> {
  for (const [name, source] of sounds) {
    let data: Uint8Array | undefined;
    try {
      data = file.readSound(source);
    } catch {
      // Damaged or huge. The word is silent.
    }
    if (data) yield { name, data };
  }
}

export async function removeImport(level: Level): Promise<void> {
  await deleteImport(level.main.folder!);
  forgetLevel(level.id);
  set(withImports(state.imports.filter((l) => l.id !== level.id)));
}

function forgetLevel(levelId: string): void {
  const kept = Object.entries(state.bests).filter(([key]) => !key.startsWith(`${levelId}/`));
  if (kept.length === Object.keys(state.bests).length) return;
  set({ bests: Object.fromEntries(kept) });
  save(BESTS_KEY, state.bests);
}

/** Forgets the best run of every deck. */
export function resetBests(): void {
  set({ bests: {}, lastRun: null });
  save(BESTS_KEY, state.bests);
}

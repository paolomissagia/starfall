import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { DECKS, type LibraryDeck } from '../core/library';
import type { GameResult } from '../game/engine';
import { BESTS_KEY, parseAppSettings, parseBests, SETTINGS_KEY } from './persistence';
import { DEFAULT_APP_SETTINGS, type AppSettings, type Best } from './types';

/**
 * A tiny app-wide store: the decks, the player's best run of each, and the settings. The last run
 * only lives in memory, to hand data between screens.
 */

export interface LastRun {
  deckId: string;
  result: GameResult;
  /** The cards in the order they fell: a missed card's `cardIndex` is its place here. */
  cardIds: string[];
  /** The best score before this run, or undefined if it was the first. */
  previousBest?: number;
}

interface State {
  loaded: boolean;
  decks: LibraryDeck[];
  bests: Record<string, Best>;
  settings: AppSettings;
  lastRun: LastRun | null;
  saveFailed: boolean;
  /** Saved data couldn't be read. Nothing is written this session, so as not to overwrite it. */
  loadFailed: boolean;
}

let state: State = {
  loaded: false,
  decks: DECKS,
  bests: {},
  settings: DEFAULT_APP_SETTINGS,
  lastRun: null,
  saveFailed: false,
  loadFailed: false,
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

export function getState(): State {
  return state;
}

export function findDeck(s: State, id: string | undefined): LibraryDeck | undefined {
  return s.decks.find((d) => d.id === id);
}

let loading: Promise<void> | null = null;

export function loadSaved(): Promise<void> {
  loading ??= (async () => {
    try {
      const settings = parseAppSettings(await AsyncStorage.getItem(SETTINGS_KEY));
      const bests = parseBests(await AsyncStorage.getItem(BESTS_KEY));
      set({ loaded: true, settings, bests });
    } catch {
      set({ loaded: true, loadFailed: true });
    }
  })();
  return loading;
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

/** Keeps a finished run for the results, and its score if it's the deck's best. */
export function finishRun({ deckId, result, cardIds }: Pick<LastRun, 'deckId' | 'result' | 'cardIds'>): void {
  const best = state.bests[deckId] as Best | undefined;
  const score = Math.max(result.score, best?.score ?? 0);
  const cleared = result.cleared || (best?.cleared ?? false);
  set({ lastRun: { deckId, result, cardIds, previousBest: best?.score } });
  if (score === best?.score && cleared === best.cleared) return;
  set({ bests: { ...state.bests, [deckId]: { score, cleared } } });
  save(BESTS_KEY, state.bests);
}

/** Forgets the best run of every deck. */
export function resetBests(): void {
  set({ bests: {}, lastRun: null });
  save(BESTS_KEY, state.bests);
}

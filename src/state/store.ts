import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Progress } from '../core/card';
import { DECKS } from '../core/library';
import { levelOf, totalUsage, type PlanSettings } from '../core/review';
import { reviewedToday, reviewSchedule, type Side } from '../core/schedule';
import type { GameResult } from '../game/engine';
import {
  DIRECTIONS_KEY,
  LAST_DECK_KEY,
  parseAppSettings,
  parseBackup,
  parseDirections,
  parseProgress,
  PROGRESS_PREFIX,
  SETTINGS_KEY,
  type Backup,
} from './persistence';
import { DEFAULT_APP_SETTINGS, type AnswerWith, type AppSettings, type Deck } from './types';

/**
 * A tiny app-wide store: the app's decks with the player's progress on them.
 * Only the progress, each deck's direction and the settings are saved, so a new
 * version of a deck applies to everyone. The last run only lives in memory, to
 * hand data between screens.
 */

export interface LastRun {
  deckId: string;
  result: GameResult;
  /** Spoken form of each card in the run, indexed by `cardIndex` for replaying missed words. */
  spokenWords?: string[];
}

interface State {
  loaded: boolean;
  /** Every deck in the app. A card that is in two (a topic and its whole level) has the same progress in both. */
  decks: Deck[];
  settings: AppSettings;
  lastDeckId: string | null;
  lastRun: LastRun | null;
  saveFailed: boolean;
  /** Saved data couldn't be read. Nothing is written this session, so as not to overwrite it. */
  loadFailed: boolean;
}

let state: State = {
  loaded: false,
  decks: DECKS.map((d) => ({ ...d, answerWith: 'back' })),
  settings: DEFAULT_APP_SETTINGS,
  lastDeckId: null,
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

export function findDeck(s: State, id: string | undefined): Deck | undefined {
  return s.decks.find((d) => d.id === id);
}

let loading: Promise<void> | null = null;

export function loadProgress(): Promise<void> {
  loading ??= (async () => {
    let settings = DEFAULT_APP_SETTINGS;
    let directions: Record<string, AnswerWith> = {};
    let lastDeckId: string | null = null;
    const progress = new Map<string, Progress>();
    let loadFailed = false;
    try {
      settings = parseAppSettings(await AsyncStorage.getItem(SETTINGS_KEY));
      directions = parseDirections(await AsyncStorage.getItem(DIRECTIONS_KEY));
      const storedLastDeck = await AsyncStorage.getItem(LAST_DECK_KEY);
      if (storedLastDeck && DECKS.some((d) => d.id === storedLastDeck)) lastDeckId = storedLastDeck;
      const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PROGRESS_PREFIX));
      for (const [key, text] of await AsyncStorage.multiGet(keys)) {
        const srs = parseProgress(text);
        if (srs) progress.set(key.slice(PROGRESS_PREFIX.length), srs);
      }
    } catch {
      loadFailed = true;
    }
    const decks = state.decks.map((deck) => ({
      ...deck,
      answerWith: directions[deck.id] ?? deck.answerWith,
      cards: deck.cards.map((card) => {
        const srs = progress.get(card.id);
        return srs ? { ...card, srs } : card;
      }),
    }));
    set({ loaded: true, settings, decks, lastDeckId, loadFailed });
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

/** Resolves once every queued write has finished (used by tests). */
export async function flushWrites(): Promise<void> {
  while (writing.size > 0) await Promise.all([...writing.values()]);
}

// ---------------------------------------------------------------- changes

/**
 * Schedules a card's next review. Saved right away, so closing the app mid-run
 * loses nothing. Only the first result of a study day counts.
 */
export function recordReview(cardId: string, side: Side, remembered: boolean, now = Date.now()): void {
  let srs: Progress | undefined;
  const decks = state.decks.map((deck) => {
    const index = deck.cards.findIndex((c) => c.id === cardId);
    if (index === -1) return deck;
    const card = deck.cards[index];
    const previous = card.srs?.[side];
    if (previous && reviewedToday(previous, now)) return deck;
    srs ??= { ...card.srs, [side]: reviewSchedule(previous, remembered, now) };
    const cards = [...deck.cards];
    cards[index] = { ...card, srs };
    return { ...deck, cards };
  });
  if (!srs) return;
  set({ decks });
  if (!state.loadFailed) save(PROGRESS_PREFIX + cardId, srs);
}

/** Chooses what falls and what to type in a deck. */
export function setDirection(deckId: string, answerWith: AnswerWith): void {
  set({ decks: state.decks.map((d) => (d.id === deckId ? { ...d, answerWith } : d)) });
  if (!state.loadFailed) save(DIRECTIONS_KEY, Object.fromEntries(state.decks.map((d) => [d.id, d.answerWith])));
}

/** Changes settings that apply to every deck. */
export function updateSettings(patch: Partial<AppSettings>): void {
  set({ settings: { ...state.settings, ...patch } });
  if (!state.loadFailed) save(SETTINGS_KEY, state.settings);
}

/** Remembers the deck the player most recently played, for quick resume on Home. */
export function rememberDeck(deckId: string): void {
  if (state.lastDeckId === deckId || !state.decks.some((d) => d.id === deckId)) return;
  set({ lastDeckId: deckId });
  if (!state.loadFailed) queue(LAST_DECK_KEY, deckId);
}

/** Serializes all settings, directions and review progress to a JSON backup string. */
export function exportBackup(): string {
  const progress: Record<string, Progress> = {};
  for (const deck of state.decks) {
    if (deck.whole) continue;
    for (const card of deck.cards) {
      if (card.srs) progress[card.id] = card.srs;
    }
  }
  const backup: Backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    directions: Object.fromEntries(state.decks.map((d) => [d.id, d.answerWith])),
    progress,
    ...(state.lastDeckId ? { lastDeck: state.lastDeckId } : {}),
  };
  return JSON.stringify(backup, null, 2);
}

/**
 * Restores settings, directions and card progress from a JSON backup string.
 * Returns the number of matching cards restored, or null if the backup is invalid.
 */
export async function importBackup(text: string): Promise<{ cards: number } | null> {
  const backup = parseBackup(text);
  if (!backup) return null;
  const progress = new Map(Object.entries(backup.progress));
  const lastDeckId = backup.lastDeck && DECKS.some((d) => d.id === backup.lastDeck) ? backup.lastDeck : null;
  const restoredIds = new Set<string>();
  const decks: Deck[] = DECKS.map((deck) => ({
    ...deck,
    answerWith: backup.directions[deck.id] ?? 'back',
    cards: deck.cards.map((card) => {
      const srs = progress.get(card.id);
      if (srs) restoredIds.add(card.id);
      return srs ? { ...card, srs } : card;
    }),
  }));

  set({ decks, settings: backup.settings, lastDeckId, loadFailed: false });

  // Remove stale progress keys that aren't in the backup before writing the restored data.
  try {
    const existing = (await AsyncStorage.getAllKeys()).filter(
      (k) => k.startsWith(PROGRESS_PREFIX) && !restoredIds.has(k.slice(PROGRESS_PREFIX.length)),
    );
    if (existing.length > 0) await AsyncStorage.multiRemove(existing);
  } catch {
    set({ saveFailed: true });
  }

  save(SETTINGS_KEY, state.settings);
  save(DIRECTIONS_KEY, Object.fromEntries(state.decks.map((d) => [d.id, d.answerWith])));
  if (lastDeckId) queue(LAST_DECK_KEY, lastDeckId);
  else void AsyncStorage.removeItem(LAST_DECK_KEY).catch(() => {});
  for (const id of restoredIds) save(PROGRESS_PREFIX + id, backup.progress[id]);
  await flushWrites();
  return { cards: restoredIds.size };
}

/**
 * What decides a deck's reviews now: its direction, the limits, and how much of
 * them its level's decks have used up.
 */
export function planSettings(deck: Deck, now: number): PlanSettings {
  const level = levelOf(deck.id);
  const used = totalUsage(
    state.decks.filter((d) => levelOf(d.id) === level),
    now,
  );
  const { newPerDay, reviewsPerDay } = state.settings;
  return { answerWith: deck.answerWith, newPerDay, reviewsPerDay, used };
}

export function finishRun(lastRun: LastRun): void {
  set({ lastRun });
}

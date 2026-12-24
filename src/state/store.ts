import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Topic } from '../core/library';
import type { Card } from '../core/parser';
import { dailyUsage, type PlanSettings } from '../core/review';
import { reviewSchedule, type Side } from '../core/schedule';
import type { GameResult } from '../game/engine';
import {
  deleteDeckRecord,
  listDeckRecords,
  readDeckRecord,
  SHARES_SPACE_WITH_LEGACY,
  writeDeckRecord,
} from './deckStorage';
import {
  DELETED_KEY,
  keepNewerProgress,
  LEGACY_KEY,
  legacyFingerprint,
  MIGRATION_KEY,
  ORDER_KEY,
  parseAppSettings,
  parseIdList,
  parseDeckRecord,
  parseLegacyDecks,
  parseMigrationProgress,
  serializeDeck,
  SETTINGS_KEY,
  sortDecks,
} from './persistence';
import { DEFAULT_APP_SETTINGS, defaultSettings, type AppSettings, type Deck } from './types';

/**
 * A tiny app-wide store. Each deck persists as its own record (a file on
 * native, a localStorage entry on web; see deckStorage). The pending import
 * and the last run only live in memory, to hand data between screens.
 *
 * Saving never touches data that failed to load: unreadable records and an
 * unreadable legacy value are left in place, and the player is told.
 */

export interface PendingImport {
  name: string;
  cards: Card[];
  skipped: number;
}

export interface LastRun {
  deckId: string;
  result: GameResult;
}

interface State {
  loaded: boolean;
  decks: Deck[];
  settings: AppSettings;
  pending: PendingImport | null;
  lastRun: LastRun | null;
  saveFailed: boolean;
  /** Some stored decks exist but couldn't be read. They were left untouched. */
  loadFailed: boolean;
}

let state: State = {
  loaded: false,
  decks: [],
  settings: DEFAULT_APP_SETTINGS,
  pending: null,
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

export function loadDecks(): Promise<void> {
  loading ??= (async () => {
    const byId = new Map<string, Deck>();
    let existing: Set<string> | null = null;
    let loadFailed = false;
    const settings = parseAppSettings(await AsyncStorage.getItem(SETTINGS_KEY).catch(() => null));
    try {
      for (const id of parseIdList(await AsyncStorage.getItem(DELETED_KEY))) deletedIds.add(id);
    } catch {
      // No tombstones readable: nothing to finish.
    }

    deckOrder = parseIdList(await AsyncStorage.getItem(ORDER_KEY).catch(() => null));

    try {
      const { texts, ids, unreadable } = await listDeckRecords();
      existing = new Set(ids);
      if (unreadable > 0) loadFailed = true;
      for (const text of texts) {
        const deck = parseDeckRecord(text);
        if (deck) byId.set(deck.id, deck);
        else loadFailed = true;
      }
    } catch {
      loadFailed = true;
    }

    // Finish deletes that failed or were interrupted last time. Tombstones are kept for good (ids
    // are tiny): removing one is never worth the risk of a deleted deck coming back.
    for (const id of deletedIds) {
      byId.delete(id);
      if (existing?.has(id)) await deleteDeckRecord(id).catch(() => {});
    }

    // Without knowing which records exist, migrating could overwrite newer records with old copies.
    if (existing) {
      try {
        loadFailed = !(await migrateLegacy(byId, existing)) || loadFailed;
      } catch {
        loadFailed = true;
      }
    }

    set({ loaded: true, settings, decks: sortDecks([...byId.values()], deckOrder), loadFailed });
    updateSaveFailed();
  })();
  return loading;
}

// ---------------------------------------------------------------- legacy migration
//
// Older versions kept every deck in one AsyncStorage value (LEGACY_KEY). Each
// deck is copied into its own record, and MIGRATION_KEY remembers which ids are
// done (copied or deleted), so a deleted deck never comes back from the old
// value. Once nothing is left to copy, the old value is ignored while it stays
// unchanged; if code built into an older APK has changed it since (say, added
// a deck), decks that aren't done are copied again. Changes that older code
// makes to decks already copied are not picked up.
//
// On native the old value is never changed: if expo-updates falls back to the
// code built into an older APK (after a rollback, or when an update crashes on
// launch), that code still finds its decks. On web there's no built-in fallback
// but localStorage holds only about 5 MB, so the old value shrinks as decks are
// copied.

/** Legacy decks without a record yet. */
const pendingLegacy = new Map<string, Deck>();
/**
 * Legacy entries kept in the old value on web but never loaded: entries that
 * aren't readable decks, and decks whose record exists but can't be read.
 */
let keptLegacy: unknown[] = [];
/** Legacy decks whose record exists but can't be read. While any are held, migration isn't complete. */
let heldLegacy = 0;
let migrationDone: string[] = [];
/** True once this session has read the old value, so it may be rewritten (web) from what's known. */
let legacyParsed = false;
/** During the launch copy, progress is saved once at the end instead of after every deck. */
let batching = false;

/**
 * Returns false when something couldn't be read: the old value itself, entries
 * in it, or decks whose record exists but couldn't be read (their legacy copy
 * is left alone and never written over the record).
 */
async function migrateLegacy(byId: Map<string, Deck>, existing: ReadonlySet<string>): Promise<boolean> {
  const progress = parseMigrationProgress(await AsyncStorage.getItem(MIGRATION_KEY));
  migrationDone = progress.done;
  const raw = await AsyncStorage.getItem(LEGACY_KEY);
  if (raw == null) return true;
  // Complete, and unchanged since: nothing new to copy.
  if (progress.completedAt === legacyFingerprint(raw)) return true;
  let legacy: ReturnType<typeof parseLegacyDecks>;
  try {
    legacy = parseLegacyDecks(raw);
  } catch {
    return false; // Not a deck list at all: leave it where it is.
  }
  legacyParsed = true;

  keptLegacy = [...legacy.invalid];
  const done = new Set([...progress.done, ...deletedIds]);
  for (const deck of legacy.decks) {
    if (done.has(deck.id)) continue;
    if (existing.has(deck.id)) {
      // Copied on an earlier launch, or held because its record exists but can't be read.
      if (!byId.has(deck.id)) {
        heldLegacy++;
        keptLegacy.push(deck);
      }
      continue;
    }
    pendingLegacy.set(deck.id, deck);
  }

  batching = true;
  try {
    for (const deck of [...pendingLegacy.values()]) {
      byId.set(deck.id, deck);
      try {
        await persistDeck(deck);
      } catch {
        // Normally still safe in the old value; if the web fallback couldn't put it back, warn.
        if (!(await legacyStillHolds(deck.id))) unsaved.add(deck.id);
      }
    }
  } finally {
    batching = false;
  }
  try {
    await saveMigrationProgress();
  } catch {
    // Everything was read; only the bookkeeping couldn't be saved (it's redone next launch).
    transientFailure = true;
  }
  return legacy.invalid.length === 0 && heldLegacy === 0;
}

/** Records that a legacy deck needs no copying any more (it was copied or deleted). */
async function markMigrated(id: string): Promise<void> {
  // Only decks copied this session; deleted ones are covered by their tombstone.
  if (!pendingLegacy.delete(id)) return;
  migrationDone = [...migrationDone, id];
  if (!batching) await saveMigrationProgress();
}

/** Saves which decks are done, frees space on web, and marks completion when nothing is left. */
async function saveMigrationProgress(): Promise<void> {
  if (SHARES_SPACE_WITH_LEGACY && legacyParsed) await writeLegacyRemainder().catch(() => {});
  const complete = pendingLegacy.size === 0 && heldLegacy === 0;
  const completedAt = complete ? legacyFingerprint(await AsyncStorage.getItem(LEGACY_KEY)) : null;
  await AsyncStorage.setItem(MIGRATION_KEY, JSON.stringify({ done: migrationDone, completedAt }));
}

/** Web only: rewrites the old value with just what still needs it, freeing space. */
function writeLegacyRemainder(except?: string): Promise<void> {
  const keep = [...[...pendingLegacy.values()].filter((d) => d.id !== except), ...keptLegacy];
  return keep.length === 0
    ? AsyncStorage.removeItem(LEGACY_KEY)
    : AsyncStorage.setItem(LEGACY_KEY, JSON.stringify(keep));
}

async function legacyStillHolds(id: string): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(LEGACY_KEY);
    return !!raw && parseLegacyDecks(raw).decks.some((d) => d.id === id);
  } catch {
    return false;
  }
}

/**
 * Writes a deck's record. For a deck still only in the old value on web, where
 * both share localStorage, a failed write (likely the quota) is retried after
 * freeing the deck's old copy, which is put back if the retry fails too.
 */
async function persistDeck(deck: Deck): Promise<void> {
  const stored = await readDeckRecord(deck.id).catch(() => null);
  const text = serializeDeck(stored ? keepNewerProgress(deck, parseDeckRecord(stored)) : deck);
  try {
    await writeDeckRecord(deck.id, text);
  } catch (error) {
    if (!SHARES_SPACE_WITH_LEGACY || !pendingLegacy.has(deck.id)) throw error;
    await writeLegacyRemainder(deck.id);
    try {
      await writeDeckRecord(deck.id, text);
    } catch (retryError) {
      await writeLegacyRemainder().catch(() => {});
      throw retryError;
    }
  }
  await markMigrated(deck.id).catch(() => {
    // The record is written; at worst the copy is skipped next launch because the record exists.
  });
}

// ---------------------------------------------------------------- saving

// Writes for the same deck run in order, so an older save never lands after a newer one.
const queues = new Map<string, Promise<void>>();
// Decks whose latest change (or deletion) isn't saved. `saveFailed` stays on until each has saved.
const unsaved = new Set<string>();
// A failure not tied to one deck (bookkeeping that is redone next launch). Shown once.
let transientFailure = false;
/** Deleted deck ids (tombstones, see DELETED_KEY). Never loaded, never copied from the old value. */
const deletedIds = new Set<string>();
/** The player's deck order (see ORDER_KEY). Empty until they first move a deck. */
let deckOrder: string[] = [];

function updateSaveFailed(): void {
  const failed = unsaved.size > 0 || transientFailure;
  if (state.saveFailed !== failed) set({ saveFailed: failed });
}

function enqueue(id: string, op: () => Promise<void>, onError: () => void): Promise<void> {
  const next = (queues.get(id) ?? Promise.resolve()).then(async () => {
    try {
      await op();
      transientFailure = false;
    } catch {
      onError();
    }
    updateSaveFailed();
  });
  queues.set(id, next);
  void next.then(() => {
    if (queues.get(id) === next) queues.delete(id);
  });
  return next;
}

/** Resolves once every queued write has finished (used by tests). */
export async function flushWrites(): Promise<void> {
  while (queues.size > 0) await Promise.all([...queues.values()]);
}

const exists = (id: string) => state.decks.some((d) => d.id === id);

// Decks with a save queued but not started. It writes the deck as it is by then, so one is enough.
const saveQueued = new Set<string>();

function saveDeck(deck: Deck): void {
  if (saveQueued.has(deck.id)) return;
  saveQueued.add(deck.id);
  void enqueue(
    deck.id,
    async () => {
      saveQueued.delete(deck.id);
      await persistDeck(state.decks.find((d) => d.id === deck.id) ?? deck);
      unsaved.delete(deck.id);
    },
    () => {
      // A save that fails after the deck was deleted has nothing left to warn about.
      if (exists(deck.id)) unsaved.add(deck.id);
    },
  );
}

function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function addDeck(name: string, cards: Card[], source?: string): Deck {
  const deck: Deck = {
    id: newId(),
    ...(source && { source }),
    name,
    cards,
    createdAt: Date.now(),
    settings: defaultSettings(),
  };
  // First, or last once the player has chosen an order (the same as sortDecks).
  set({ decks: deckOrder.length === 0 ? [deck, ...state.decks] : [...state.decks, deck] });
  saveDeck(deck);
  return deck;
}

export function updateDeck(id: string, patch: Partial<Omit<Deck, 'id'>>): void {
  const current = state.decks.find((d) => d.id === id);
  if (!current) return;
  const deck = { ...current, ...patch };
  set({ decks: state.decks.map((d) => (d.id === id ? deck : d)) });
  saveDeck(deck);
}

/** Moves a deck to another place on the home screen, and keeps the order from then on. */
export function moveDeck(id: string, to: number): void {
  const deck = findDeck(state, id);
  if (!deck || to < 0 || to >= state.decks.length || state.decks[to] === deck) return;
  const decks = state.decks.filter((d) => d !== deck);
  decks.splice(to, 0, deck);
  deckOrder = decks.map((d) => d.id);
  set({ decks });
  void enqueue(
    ORDER_KEY,
    () => AsyncStorage.setItem(ORDER_KEY, JSON.stringify(deckOrder)),
    () => {
      transientFailure = true;
    },
  );
}

export function deleteDeck(id: string): void {
  set({ decks: state.decks.filter((d) => d.id !== id) });
  void enqueue(
    id,
    async () => {
      unsaved.delete(id);
      // The tombstone goes first: if removing the record then fails, the next launch finishes it.
      deletedIds.add(id);
      await AsyncStorage.setItem(DELETED_KEY, JSON.stringify([...deletedIds]));
      await deleteDeckRecord(id).catch(() => {});
      // Never copy it from the old value again.
      await markMigrated(id).catch(() => {});
    },
    () => {
      // Not even the tombstone was saved: the deck will be back next launch. Warn once.
      transientFailure = true;
    },
  );
}

/** Changes a card's text and keeps its progress. */
export function updateCard(deckId: string, cardIndex: number, text: Pick<Card, 'front' | 'back'>): void {
  const cards = findDeck(state, deckId)?.cards;
  if (!cards?.[cardIndex]) return;
  updateDeck(deckId, { cards: cards.map((c, i) => (i === cardIndex ? { ...c, ...text } : c)) });
}

/** Deletes a card, unless it's the last one: a deck without cards isn't valid. */
export function deleteCard(deckId: string, cardIndex: number): void {
  const cards = findDeck(state, deckId)?.cards;
  if (!cards?.[cardIndex] || cards.length === 1) return;
  updateDeck(deckId, { cards: cards.filter((_, i) => i !== cardIndex) });
}

/** Schedules a card's next review. Saved right away, so closing the app mid-run loses nothing. */
export function recordReview(deckId: string, cardIndex: number, side: Side, remembered: boolean, now = Date.now()): void {
  const deck = findDeck(state, deckId);
  const card = deck?.cards[cardIndex];
  if (!deck || !card) return;
  const schedule = reviewSchedule(card.srs?.[side], remembered, now);
  const cards = [...deck.cards];
  cards[cardIndex] = { ...card, srs: { ...card.srs, [side]: schedule } };
  updateDeck(deckId, { cards });
}

/**
 * Adds a built-in deck, or returns the one already added. Cards that another
 * deck has too (a topic and its full level) start with the progress made there.
 */
export function addTopic(topic: Topic): Deck {
  const added = state.decks.find((d) => d.source === topic.id);
  if (added) return added;
  const progress = new Map<string, NonNullable<Card['srs']>>();
  for (const { source, cards } of state.decks) {
    if (!source) continue;
    for (const { id, srs } of cards) {
      if (id && srs && reviews(srs) > reviews(progress.get(id))) progress.set(id, srs);
    }
  }
  const cards = topic.cards.map((card) => {
    const srs = card.id ? progress.get(card.id) : undefined;
    return srs ? { ...card, srs } : card;
  });
  return addDeck(topic.name, cards, topic.id);
}

function reviews(srs: Card['srs']): number {
  return (srs?.back?.log.length ?? 0) + (srs?.front?.log.length ?? 0);
}

export function setPending(pending: PendingImport | null): void {
  set({ pending });
}

/** Changes settings that apply to every deck. */
export function updateSettings(patch: Partial<AppSettings>): void {
  set({ settings: { ...state.settings, ...patch } });
  void enqueue(
    SETTINGS_KEY,
    () => AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)),
    () => {
      transientFailure = true;
    },
  );
}

/**
 * What decides a deck's reviews now: its direction, the limits, and how much of
 * them all decks together have used up.
 */
export function planSettings(deck: Deck, now: number): PlanSettings {
  const used = { fresh: 0, total: 0 };
  for (const { cards } of state.decks) {
    const usage = dailyUsage(cards, now);
    used.fresh += usage.fresh;
    used.total += usage.total;
  }
  const { newPerDay, reviewsPerDay } = state.settings;
  return { answerWith: deck.settings.answerWith, newPerDay, reviewsPerDay, used };
}

export function finishRun(lastRun: LastRun): void {
  set({ lastRun });
}

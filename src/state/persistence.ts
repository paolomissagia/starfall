import type { Card } from '../core/parser';
import { normalizeSchedule, type Side } from '../core/schedule';
import { SPEECH_LANGUAGES, type Speech } from '../core/speech';
import {
  DEFAULT_APP_SETTINGS,
  defaultSettings,
  LIMIT_RANGES,
  type AnswerWith,
  type AppSettings,
  type Deck,
  type DeckSettings,
} from './types';

/**
 * How decks are written to storage, and how stored data is read back safely.
 *
 * Each deck is its own record, so a deck that can't be read never causes the
 * others to be overwritten. Records carry a schema version for future changes.
 */

export const SCHEMA_VERSION = 1;

/** The old format: every deck in one AsyncStorage value. Read once, then migrated. */
export const LEGACY_KEY = 'starfall.decks.v1';
/**
 * Migration progress: the legacy deck ids already copied or deleted, and, once
 * nothing is left to copy, a fingerprint of the legacy value at that point.
 * While the value still matches it is ignored; if older built-in code changed
 * it since, migration runs again for decks that aren't done.
 */
export const MIGRATION_KEY = 'starfall.decks.migration';

/**
 * Ids of deleted decks (tombstones), kept for good. Written before a deck's
 * record is removed, so a delete that fails or is interrupted is finished on
 * the next launch instead of the deck coming back, and the legacy migration
 * never copies these again.
 */
export const DELETED_KEY = 'starfall.decks.deleted';

/** Deck ids in the order the player chose. Missing until they first move a deck. */
export const ORDER_KEY = 'starfall.decks.order';

/** App-wide settings: the daily limits, whether capitals count and whether words are spoken. */
export const SETTINGS_KEY = 'starfall.settings';

/** Reads the app-wide settings; anything missing or unreadable gets its default. */
export function parseAppSettings(text: string | null): AppSettings {
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Unreadable: use the defaults.
  }
  const v = isObject(data) ? data : {};
  return {
    newPerDay: limit(v.newPerDay, LIMIT_RANGES.newPerDay, DEFAULT_APP_SETTINGS.newPerDay),
    reviewsPerDay: limit(v.reviewsPerDay, LIMIT_RANGES.reviewsPerDay, DEFAULT_APP_SETTINGS.reviewsPerDay),
    ignoreCase: typeof v.ignoreCase === 'boolean' ? v.ignoreCase : DEFAULT_APP_SETTINGS.ignoreCase,
    sound: typeof v.sound === 'boolean' ? v.sound : DEFAULT_APP_SETTINGS.sound,
  };
}

export function parseIdList(text: string | null): string[] {
  try {
    const data: unknown = text ? JSON.parse(text) : [];
    return Array.isArray(data) ? data.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export interface MigrationProgress {
  done: string[];
  /** Fingerprint of the legacy value when migration completed, or null if not complete. */
  completedAt: string | null;
}

export function parseMigrationProgress(text: string | null): MigrationProgress {
  try {
    const data: unknown = text ? JSON.parse(text) : null;
    if (isObject(data) && Array.isArray(data.done)) {
      return {
        done: data.done.filter((id): id is string => typeof id === 'string'),
        completedAt: typeof data.completedAt === 'string' ? data.completedAt : null,
      };
    }
  } catch {
    // Unreadable progress: start over. Copies are skipped for decks that already have a record.
  }
  return { done: [], completedAt: null };
}

/**
 * Cheap fingerprint of the legacy value (null when absent). The old format
 * puts new decks first, so its length and start change whenever one is added.
 */
export function legacyFingerprint(raw: string | null): string {
  if (raw == null) return 'none';
  let h = 0x811c9dc5;
  const head = raw.slice(0, 65536);
  for (let i = 0; i < head.length; i++) {
    h ^= head.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${raw.length}:${(h >>> 0).toString(16)}`;
}

export function serializeDeck(deck: Deck): string {
  return JSON.stringify({ v: SCHEMA_VERSION, deck });
}

/** Parses one stored record. Returns null when it isn't a deck this version understands. */
export function parseDeckRecord(text: string): Deck | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(data) || data.v !== SCHEMA_VERSION) return null;
  return normalizeDeck(data.deck);
}

/**
 * Reads the legacy single-value format. Throws if the value is not a deck list.
 * `invalid` holds the raw entries that aren't readable decks.
 */
export function parseLegacyDecks(text: string): { decks: Deck[]; invalid: unknown[] } {
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) throw new Error('Legacy decks are not a list');
  const decks: Deck[] = [];
  const invalid: unknown[] = [];
  for (const entry of data) {
    const deck = normalizeDeck(entry);
    if (deck) decks.push(deck);
    else invalid.push(entry);
  }
  return { decks, invalid };
}

/** Validates loosely typed data into a Deck, filling in defaults for missing fields. */
export function normalizeDeck(value: unknown): Deck | null {
  if (!isObject(value) || typeof value.id !== 'string' || !value.id || !Array.isArray(value.cards)) return null;
  const cards: Card[] = value.cards
    .filter((c): c is Card => isObject(c) && typeof c.front === 'string' && typeof c.back === 'string')
    .map(normalizeProgress);
  if (cards.length === 0) return null;
  return {
    id: value.id,
    ...(typeof value.source === 'string' && { source: value.source }),
    name: typeof value.name === 'string' && value.name ? value.name : 'Untitled deck',
    cards,
    createdAt: finiteNumber(value.createdAt, 0),
    settings: normalizeSettings(value.settings),
  };
}

const SIDES: readonly Side[] = ['back', 'front'];

/** Checks a card's review schedules. A bad one is repaired or dropped; the card is always kept. */
function normalizeProgress(card: Card): Card {
  if (card.srs === undefined) return card;
  const { srs, ...rest } = card;
  const valid: Card['srs'] = {};
  for (const side of SIDES) {
    const schedule = normalizeSchedule(isObject(srs) ? srs[side] : undefined);
    if (schedule) valid[side] = schedule;
  }
  return Object.keys(valid).length > 0 ? { ...rest, srs: valid } : rest;
}

/**
 * Keeps review progress that `stored` has and `deck` doesn't, by the longer
 * review log. Another browser tab may have saved reviews since this one loaded.
 */
export function keepNewerProgress(deck: Deck, stored: Deck | null): Deck {
  if (!stored || stored.cards.length !== deck.cards.length) return deck;
  let changed = false;
  const cards = deck.cards.map((card, i) => {
    const other = stored.cards[i];
    if (!other.srs || other.front !== card.front || other.back !== card.back) return card;
    const srs = { ...card.srs };
    let newer = false;
    for (const side of SIDES) {
      const theirs = other.srs[side];
      if (theirs && theirs.log.length > (srs[side]?.log.length ?? 0)) {
        srs[side] = theirs;
        newer = true;
      }
    }
    if (!newer) return card;
    changed = true;
    return { ...card, srs };
  });
  return changed ? { ...deck, cards } : deck;
}

const ANSWER_WITH: readonly AnswerWith[] = ['back', 'front', 'mixed'];

function normalizeSettings(value: unknown): DeckSettings {
  const s = defaultSettings();
  if (!isObject(value)) return s;
  const speech = normalizeSpeech(value.speech);
  return {
    answerWith: ANSWER_WITH.includes(value.answerWith as AnswerWith) ? (value.answerWith as AnswerWith) : s.answerWith,
    ...(speech && { speech }),
  };
}

function normalizeSpeech(value: unknown): Speech | undefined {
  if (!isObject(value) || typeof value.language !== 'string' || !Object.hasOwn(SPEECH_LANGUAGES, value.language)) return undefined;
  const side = SIDES.find((s) => s === value.side);
  return side && { language: value.language, side };
}

function limit(value: unknown, { min, max }: { min: number; max: number }, fallback: number): number {
  return Math.min(max, Math.max(min, Math.round(finiteNumber(value, fallback))));
}

/**
 * The order the home screen shows: newest first or, once the player has moved
 * a deck, their order (`order`, deck ids) followed by decks added since.
 */
export function sortDecks(decks: Deck[], order: readonly string[]): Deck[] {
  if (order.length === 0) return [...decks].sort((a, b) => b.createdAt - a.createdAt);
  const rank = new Map(order.map((id, i) => [id, i]));
  const rankOf = (d: Deck) => rank.get(d.id) ?? order.length;
  return [...decks].sort((a, b) => rankOf(a) - rankOf(b) || a.createdAt - b.createdAt);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function finiteNumber(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

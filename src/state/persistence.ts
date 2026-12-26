import type { Progress } from '../core/card';
import { normalizeSchedule, type Side } from '../core/schedule';
import { DEFAULT_APP_SETTINGS, LIMIT_RANGES, type AnswerWith, type AppSettings } from './types';

/**
 * What is saved on the device, and how it's read back safely. The decks
 * themselves come with the app and are never saved.
 */

/** Followed by a card's id: its review schedules. One value a card, so a review saves only its own card. */
export const PROGRESS_PREFIX = 'starfall.progress.';

/** The direction chosen for each deck, by deck id. */
export const DIRECTIONS_KEY = 'starfall.directions';

/** App-wide settings: the daily limits, whether capitals count, whether words are spoken and the daily reminder. */
export const SETTINGS_KEY = 'starfall.settings';

/** The last deck played, for the quick-resume button on Home. */
export const LAST_DECK_KEY = 'starfall.lastDeck';

export interface Backup {
  version: 1;
  exportedAt: string;
  settings: AppSettings;
  directions: Record<string, AnswerWith>;
  progress: Record<string, Progress>;
  lastDeck?: string;
}

/** Reads the app-wide settings; anything missing or unreadable gets its default. */
export function parseAppSettings(text: string | null): AppSettings {
  return parseAppSettingsObject(parseObject(text));
}

function parseAppSettingsObject(v: Record<string, unknown>): AppSettings {
  return {
    newPerDay: limit(v.newPerDay, LIMIT_RANGES.newPerDay, DEFAULT_APP_SETTINGS.newPerDay),
    reviewsPerDay: limit(v.reviewsPerDay, LIMIT_RANGES.reviewsPerDay, DEFAULT_APP_SETTINGS.reviewsPerDay),
    ignoreCase: typeof v.ignoreCase === 'boolean' ? v.ignoreCase : DEFAULT_APP_SETTINGS.ignoreCase,
    sound: typeof v.sound === 'boolean' ? v.sound : DEFAULT_APP_SETTINGS.sound,
    reminder: typeof v.reminder === 'boolean' ? v.reminder : DEFAULT_APP_SETTINGS.reminder,
    reminderTime: limit(v.reminderTime, { min: 0, max: 24 * 60 - 1 }, DEFAULT_APP_SETTINGS.reminderTime),
  };
}

const SIDES: readonly Side[] = ['back', 'front'];

/** Reads a card's schedules. A bad one is repaired or dropped. */
export function parseProgress(text: string | null): Progress | undefined {
  return parseProgressObject(parseObject(text));
}

function parseProgressObject(stored: Record<string, unknown>): Progress | undefined {
  const progress: Progress = {};
  for (const side of SIDES) {
    const schedule = normalizeSchedule(stored[side]);
    if (schedule) progress[side] = schedule;
  }
  return Object.keys(progress).length > 0 ? progress : undefined;
}

const ANSWER_WITH: readonly unknown[] = ['back', 'front', 'mixed'] satisfies AnswerWith[];

export function parseDirections(text: string | null): Record<string, AnswerWith> {
  return parseDirectionsObject(parseObject(text));
}

function parseDirectionsObject(raw: Record<string, unknown>): Record<string, AnswerWith> {
  const entries = Object.entries(raw);
  return Object.fromEntries(entries.filter((e): e is [string, AnswerWith] => ANSWER_WITH.includes(e[1])));
}

/** Validates a JSON backup produced by exportBackup. Returns null if the input isn't a valid backup. */
export function parseBackup(text: string): Backup | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(raw) || raw.version !== 1 || !isObject(raw.progress)) return null;
  const progress: Record<string, Progress> = {};
  for (const [cardId, entry] of Object.entries(raw.progress)) {
    if (!isObject(entry)) continue;
    const parsed = parseProgressObject(entry);
    if (parsed) progress[cardId] = parsed;
  }
  return {
    version: 1,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    settings: isObject(raw.settings) ? parseAppSettingsObject(raw.settings) : { ...DEFAULT_APP_SETTINGS },
    directions: isObject(raw.directions) ? parseDirectionsObject(raw.directions) : {},
    progress,
    ...(typeof raw.lastDeck === 'string' && raw.lastDeck ? { lastDeck: raw.lastDeck } : {}),
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseObject(text: string | null): Record<string, unknown> {
  try {
    const data: unknown = text ? JSON.parse(text) : null;
    if (isObject(data)) return data;
  } catch {
    // Unreadable: the same as missing.
  }
  return {};
}

function limit(value: unknown, { min, max }: { min: number; max: number }, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

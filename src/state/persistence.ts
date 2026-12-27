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

/** Reads the app-wide settings; anything missing or unreadable gets its default. */
export function parseAppSettings(text: string | null): AppSettings {
  const v = parseObject(text);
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
  const stored = parseObject(text);
  const progress: Progress = {};
  for (const side of SIDES) {
    const schedule = normalizeSchedule(stored[side]);
    if (schedule) progress[side] = schedule;
  }
  return Object.keys(progress).length > 0 ? progress : undefined;
}

const ANSWER_WITH: readonly unknown[] = ['back', 'front', 'mixed'] satisfies AnswerWith[];

export function parseDirections(text: string | null): Record<string, AnswerWith> {
  const entries = Object.entries(parseObject(text));
  return Object.fromEntries(entries.filter((e): e is [string, AnswerWith] => ANSWER_WITH.includes(e[1])));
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

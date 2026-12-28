import { DEFAULT_APP_SETTINGS, type AppSettings, type Best } from './types';

/** What is saved on the device, and how it's read back safely. */

/** The best run of each deck, by deck id. */
export const BESTS_KEY = 'starfall.bests';

/** App-wide settings. */
export const SETTINGS_KEY = 'starfall.settings';

/** Reads the app-wide settings; anything missing or unreadable gets its default. */
export function parseAppSettings(text: string | null): AppSettings {
  const { sound } = parseObject(text);
  return { sound: typeof sound === 'boolean' ? sound : DEFAULT_APP_SETTINGS.sound };
}

/** Reads the best runs. Unreadable ones are dropped. */
export function parseBests(text: string | null): Record<string, Best> {
  const bests: Record<string, Best> = {};
  for (const [deckId, best] of Object.entries(parseObject(text))) {
    if (!isObject(best) || typeof best.score !== 'number' || !Number.isFinite(best.score)) continue;
    bests[deckId] = { score: Math.max(0, Math.round(best.score)), cleared: best.cleared === true };
  }
  return bests;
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

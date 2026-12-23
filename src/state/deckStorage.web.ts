import AsyncStorage from '@react-native-async-storage/async-storage';

import type { StoredRecords } from './deckStorage.types';

/** Web: one localStorage entry per deck (AsyncStorage maps to localStorage). */

const PREFIX = 'starfall.deck.';

/** Records and the legacy value share localStorage's quota (about 5 MB). */
export const SHARES_SPACE_WITH_LEGACY = true;

export async function listDeckRecords(): Promise<StoredRecords> {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
  const texts: string[] = [];
  let unreadable = 0;
  for (const [, value] of await AsyncStorage.multiGet(keys)) {
    if (value == null) unreadable++;
    else texts.push(value);
  }
  return { texts, ids: keys.map((k) => k.slice(PREFIX.length)), unreadable };
}

/** The record as it is now: another tab may have saved it since this one loaded. */
export async function readDeckRecord(id: string): Promise<string | null> {
  return AsyncStorage.getItem(PREFIX + id);
}

export async function writeDeckRecord(id: string, text: string): Promise<void> {
  await AsyncStorage.setItem(PREFIX + id, text);
}

export async function deleteDeckRecord(id: string): Promise<void> {
  await AsyncStorage.removeItem(PREFIX + id);
}

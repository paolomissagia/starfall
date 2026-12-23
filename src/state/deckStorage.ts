import { Directory, File, Paths } from 'expo-file-system';

import type { StoredRecords } from './deckStorage.types';

/**
 * Native: one JSON file per deck in the app's document directory. Files have
 * no practical size limit, unlike AsyncStorage on Android (6 MB in total, and
 * values over about 2 MB can't be read back).
 *
 * A save writes `<id>.tmp` and then moves it over `<id>.json`. If the app dies
 * after the temp file is complete but before the move finishes (the move
 * deletes the old file first), loading uses the temp file: it's the newest.
 * The next save of that deck moves a fresh one into place.
 */

const EXT = '.json';
const TMP = '.tmp';

/** Native storage has its own space; nothing is shared with the legacy AsyncStorage value. */
export const SHARES_SPACE_WITH_LEGACY = false;

function dir(): Directory {
  return new Directory(Paths.document, 'decks');
}

function fileFor(id: string, ext = EXT): File {
  return new File(dir(), `${encodeURIComponent(id)}${ext}`);
}

export async function listDeckRecords(): Promise<StoredRecords> {
  const d = dir();
  if (!d.exists) return { texts: [], ids: [], unreadable: 0 };
  const files = new Map<string, File>();
  const temps = new Map<string, File>();
  let unreadable = 0;
  for (const entry of d.list()) {
    // One odd file (a name that doesn't decode, say) must not hide the other decks.
    try {
      if (!(entry instanceof File)) continue;
      const name = entry.name;
      if (name.endsWith(EXT)) files.set(decodeURIComponent(name.slice(0, -EXT.length)), entry);
      else if (name.endsWith(TMP)) temps.set(decodeURIComponent(name.slice(0, -TMP.length)), entry);
    } catch {
      unreadable++;
    }
  }
  // A complete temp file is the newest save of its deck, interrupted before (or during) the move
  // into place: use it over the record. A half-written one is a save that never finished: delete it.
  for (const [id, tmp] of temps) {
    let complete = false;
    try {
      JSON.parse(await tmp.text());
      complete = true;
    } catch {
      // Half-written.
    }
    if (complete) files.set(id, tmp);
    else {
      try {
        tmp.delete();
      } catch {
        // Left for the next save of this deck to replace.
      }
    }
  }

  const texts: string[] = [];
  for (const file of files.values()) {
    try {
      texts.push(await file.text());
    } catch {
      unreadable++;
    }
  }
  return { texts, ids: [...files.keys()], unreadable };
}

/** Only one copy of the app runs, so what's in memory is always the newest: nothing to re-read. */
export async function readDeckRecord(_id: string): Promise<string | null> {
  return null;
}

/** Writes to a temporary file first, so a crash mid-write never leaves a half-written deck. */
export async function writeDeckRecord(id: string, text: string): Promise<void> {
  const d = dir();
  d.create({ idempotent: true, intermediates: true });
  const tmp = fileFor(id, TMP);
  await tmp.write(text);
  await tmp.move(fileFor(id), { overwrite: true });
}

/** Removes the temp file first: a complete one left behind would be loaded as the deck. */
export async function deleteDeckRecord(id: string): Promise<void> {
  for (const f of [fileFor(id, TMP), fileFor(id)]) if (f.exists) f.delete();
}

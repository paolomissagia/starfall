import { Directory, File, Paths } from 'expo-file-system';

import type { ImportedDeck } from '../core/import';

/**
 * Where imported decks are kept: a folder for each, with its sounds and `deck.json`. That file is
 * written last, so a folder without it is an import that was interrupted, and is cleared away.
 * The web keeps them in a database (importFiles.web.ts).
 */

const DECK_FILE = 'deck.json';
const root = () => new Directory(Paths.document, 'imports');

export interface StoredImport {
  deck: ImportedDeck;
  /** Names the place its sounds are in: the time of the import, so a newer one has a higher number. */
  folder: string;
}

export async function listImports(): Promise<StoredImport[]> {
  if (!root().exists) return [];
  const found: StoredImport[] = [];
  for (const dir of root().list()) {
    if (!(dir instanceof Directory)) continue;
    const deck = await readDeck(new File(dir, DECK_FILE));
    if (deck) found.push({ deck, folder: dir.name });
    else dir.delete();
  }
  return found;
}

async function readDeck(file: File): Promise<ImportedDeck | undefined> {
  if (!file.exists) return undefined;
  const text = await file.text();
  try {
    return JSON.parse(text) as ImportedDeck;
  } catch {
    // The app was closed while writing it.
    return undefined;
  }
}

/** Saves a deck and its sounds. `sounds` unpacks them one at a time, to never hold them all in memory. */
export async function saveImport(
  { deck, folder }: StoredImport,
  sounds: Iterable<{ name: string; data: Uint8Array }>,
): Promise<void> {
  const dir = new Directory(root(), folder);
  try {
    dir.create({ intermediates: true });
    for (const { name, data } of sounds) await new File(dir, name).write(data);
    await new File(dir, DECK_FILE).write(JSON.stringify(deck));
  } catch (e) {
    if (dir.exists) dir.delete();
    throw e;
  }
}

export async function deleteImport(folder: string): Promise<void> {
  const dir = new Directory(root(), folder);
  if (dir.exists) dir.delete();
}

/** What to play for each sound of a deck. Call `release` when they're no longer needed. */
export async function openSounds(folder: string): Promise<{ find: (name: string) => string; release: () => void }> {
  const dir = new Directory(root(), folder);
  return { find: (name) => new File(dir, name).uri, release: () => {} };
}

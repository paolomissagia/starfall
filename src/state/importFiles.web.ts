import type { ImportedDeck } from '../core/import';
import type { StoredImport } from './importFiles';

/**
 * Where imported decks are kept on the web: IndexedDB, as localStorage is too small for sounds.
 * A deck is written after its sounds, so sounds without a deck are from an import that was
 * interrupted, and are cleared away.
 */

const DECKS = 'decks';
const SOUNDS = 'sounds';

let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('starfall-imports', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(DECKS);
      // By [folder, name].
      request.result.createObjectStore(SOUNDS);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((e: unknown) => {
    opening = null;
    throw e;
  });
  return opening;
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Runs the writes and resolves once they're really on disk. */
async function write(work: (decks: IDBObjectStore, sounds: IDBObjectStore) => void): Promise<void> {
  const transaction = (await open()).transaction([DECKS, SOUNDS], 'readwrite');
  work(transaction.objectStore(DECKS), transaction.objectStore(SOUNDS));
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

const soundsIn = (folder: string) => IDBKeyRange.bound([folder], [folder, []]);

export async function listImports(): Promise<StoredImport[]> {
  // Some browsers have none in private windows. Nothing can be there then.
  if (typeof indexedDB === 'undefined') return [];
  const transaction = (await open()).transaction([DECKS, SOUNDS]);
  const [stored, keys] = await Promise.all([
    result(transaction.objectStore(DECKS).getAll() as IDBRequest<StoredImport[]>),
    result(transaction.objectStore(SOUNDS).getAllKeys()) as Promise<[string, string][]>,
  ]);
  const folders = new Set(stored.map((s) => s.folder));
  // Recent ones may be from an import going on in another tab.
  const old = (folder: string) => Date.now() - Number(folder) > 60 * 60 * 1000;
  const orphans = new Set(keys.map(([folder]) => folder).filter((folder) => !folders.has(folder) && old(folder)));
  if (orphans.size > 0) await write((_, sounds) => orphans.forEach((folder) => sounds.delete(soundsIn(folder))));
  return stored;
}

export async function saveImport(
  { deck, folder }: { deck: ImportedDeck; folder: string },
  sounds: Iterable<{ name: string; data: Uint8Array }>,
): Promise<void> {
  try {
    for (const { name, data } of sounds) {
      const blob = new Blob([data as Uint8Array<ArrayBuffer>], { type: mimeType(name) });
      await write((_, store) => store.put(blob, [folder, name]));
    }
    await write((decks) => decks.put({ deck, folder }, folder));
  } catch (e) {
    await deleteImport(folder).catch(() => {});
    throw e;
  }
}

export async function deleteImport(folder: string): Promise<void> {
  await write((decks, sounds) => {
    decks.delete(folder);
    sounds.delete(soundsIn(folder));
  });
}

export async function openSounds(folder: string): Promise<{ find: (name: string) => string | undefined; release: () => void }> {
  const store = (await open()).transaction(SOUNDS).objectStore(SOUNDS);
  const [keys, blobs] = await Promise.all([
    result(store.getAllKeys(soundsIn(folder))) as Promise<[string, string][]>,
    result(store.getAll(soundsIn(folder)) as IDBRequest<Blob[]>),
  ]);
  const urls = new Map(keys.map(([, name], i) => [name, URL.createObjectURL(blobs[i])]));
  return { find: (name) => urls.get(name), release: () => urls.forEach((url) => URL.revokeObjectURL(url)) };
}

/** Browsers go by this, not by the name. */
function mimeType(name: string): string {
  const types: Record<string, string> = {
    mp3: 'audio/mpeg',
    ogg: 'audio/ogg',
    oga: 'audio/ogg',
    opus: 'audio/ogg',
    wav: 'audio/wav',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    flac: 'audio/flac',
    '3gp': 'audio/3gpp',
  };
  return types[name.split('.').at(-1) ?? ''] ?? 'audio/mpeg';
}

import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';

import { ImportError, MAX_FILE_BYTES } from '../core/import';

export interface PickedFile {
  name: string;
  data: Uint8Array;
}

/** Lets the player pick a file. Null if they changed their mind. */
export async function pickFile(): Promise<PickedFile | null> {
  // Any type: phones don't know .apkg, and would leave it grey.
  const picked = await getDocumentAsync({ copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const [{ uri, name, size }] = picked.assets;
  const copy = new File(uri);
  try {
    if ((size ?? copy.size ?? 0) > MAX_FILE_BYTES) throw new ImportError('This file is too big to import.');
    return { name, data: await copy.bytes() };
  } finally {
    try {
      copy.delete();
    } catch {
      // It's in the cache, which the system clears.
    }
  }
}

import { getDocumentAsync } from 'expo-document-picker';

import { ImportError, MAX_FILE_BYTES } from '../core/import';
import type { PickedFile } from './pickFile';

/** Lets the player pick a file. Null if they changed their mind. */
export async function pickFile(): Promise<PickedFile | null> {
  const picked = await getDocumentAsync({ base64: false });
  if (picked.canceled) return null;
  const [{ uri, name, file }] = picked.assets;
  URL.revokeObjectURL(uri);
  if (!file) throw new Error('The browser gave no file');
  if (file.size > MAX_FILE_BYTES) throw new ImportError('This file is too big to import.');
  return { name, data: new Uint8Array(await file.arrayBuffer()) };
}

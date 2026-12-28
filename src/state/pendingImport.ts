import type { DeckFile } from '../core/import';

// Handed from the button to the preview. In memory only, and big, so it goes when the preview closes.
let pending: DeckFile | null = null;

export function setPendingImport(file: DeckFile | null): void {
  pending = file;
}

export function getPendingImport(): DeckFile | null {
  return pending;
}

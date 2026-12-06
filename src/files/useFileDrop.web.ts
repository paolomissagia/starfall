import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';

import { readBrowserFile } from './pickDeckFile.web';
import type { PickedFile } from './shared';

/** Focused screens currently accepting dropped files. */
let accepting = 0;

function isFileDrag(e: DragEvent): boolean {
  return !!e.dataTransfer?.types.includes('Files');
}

/**
 * Web: stops the browser from opening a file dropped anywhere on the page, which would navigate
 * away from the app. Mount once at the root; useFileDrop handles drops on screens that accept them.
 */
export function useDropGuard(): void {
  useEffect(() => {
    // Only file drags: dragging text into a field must keep working. Where no screen takes
    // files, the cursor says so instead of promising a drop that does nothing.
    const block = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      if (accepting === 0 && e.dataTransfer) e.dataTransfer.dropEffect = 'none';
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);
}

/**
 * Web: lets the player drop a deck file anywhere on the page while the calling
 * screen is focused. Screens underneath in the stack (e.g. home during a run)
 * stop listening. Returns whether a file is being dragged.
 */
export function useFileDrop(onFile: (file: PickedFile) => void, onError: (error: unknown) => void): boolean {
  const focused = useIsFocused();
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (!focused) return;
    accepting++;
    const over = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false);
    };
    const drop = async (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (!file) return;
      try {
        onFile(await readBrowserFile(file));
      } catch (err) {
        onError(err);
      }
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      accepting--;
      setDragging(false);
    };
  }, [focused, onFile, onError]);
  return dragging;
}

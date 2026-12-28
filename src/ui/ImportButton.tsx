import { router } from 'expo-router';
import { useState } from 'react';

import { ImportError, readDeckFile } from '../core/import';
import { setPendingImport } from '../state/pendingImport';
import { pickFile } from '../state/pickFile';
import { Button } from './kit';
import { toast } from './toast';

/** Picks a file and reads it, then shows what's in it. */
export function ImportButton() {
  const [reading, setReading] = useState(false);

  const pick = async () => {
    try {
      const picked = await pickFile();
      if (!picked) return;
      setReading(true);
      // Reading keeps the app busy, so the button changes first.
      await new Promise((resolve) => setTimeout(resolve, 50));
      setPendingImport(readDeckFile(picked.name, picked.data));
      router.push('/import');
    } catch (e) {
      toast(e instanceof ImportError ? e.message : 'This file couldn’t be opened.');
    } finally {
      setReading(false);
    }
  };

  return (
    <Button label={reading ? 'Reading…' : 'Import a deck'} disabled={reading} onPress={() => void pick()} />
  );
}

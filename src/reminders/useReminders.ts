import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useStore } from '../state/store';
import { syncReminders } from './reminders';

/** Keeps the scheduled reminders up to date. */
export function useReminders(): void {
  const loaded = useStore((s) => s.loaded);
  const settings = useStore((s) => s.settings);
  const lastRun = useStore((s) => s.lastRun);
  // Primitive selector so direction changes resync reminders without firing on every graded card.
  const directions = useStore((s) => s.decks.map((d) => d.answerWith).join(','));

  useEffect(() => {
    if (loaded) void syncReminders();
  }, [loaded, settings, lastRun, directions]);

  // Leaving the app catches cards graded in a run that wasn't finished; coming
  // back catches a permission changed in the system's settings.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' || s === 'active') void syncReminders();
    });
    return () => sub.remove();
  }, []);
}

import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { planReminders } from '../core/reminder';
import { getState } from '../state/store';
import { colors } from '../ui/theme';

/**
 * The daily reminder: notifications scheduled on the phone itself, so there's
 * no server and no push token. Their text is fixed when scheduled, which is why
 * they're planned again whenever the progress or the settings change.
 */

const CHANNEL = 'reminders';

/** Android asks for the permission only once there is a channel. */
async function createChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Daily reminder',
    importance: AndroidImportance.DEFAULT,
    lightColor: colors.accent,
  });
}

export async function canNotify(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Asks for the permission if the system still lets us. Says whether we have it. */
export async function askToNotify(): Promise<boolean> {
  await createChannel();
  if (await canNotify()) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let lastSignature: string | null = null;

async function schedule(): Promise<void> {
  const { decks, settings, loaded, loadFailed } = getState();
  if (!loaded) return;
  // Without the progress, what's due isn't known.
  if (!settings.reminder || loadFailed || !(await canNotify())) {
    if (lastSignature === 'off') return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    lastSignature = 'off';
    return;
  }
  const plan = planReminders(decks, settings, settings.reminderTime, Date.now());
  const signature = JSON.stringify(plan);
  if (signature === lastSignature) return;

  await Notifications.cancelAllScheduledNotificationsAsync();
  await createChannel();
  await Promise.all(
    plan.map(({ at, title, body }) =>
      Notifications.scheduleNotificationAsync({
        content: { title, body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      }),
    ),
  );
  lastSignature = signature;
}

let queue: Promise<void> = Promise.resolve();

/** Plans the reminders again. Calls run one at a time, so two can't both add theirs. */
export function syncReminders(): Promise<void> {
  queue = queue.then(schedule).catch((e: unknown) => console.warn('Scheduling reminders failed', e));
  return queue;
}

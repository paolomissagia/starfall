import type { AnswerWith, DailyLimits } from '../state/types';
import type { DeckCard } from './card';
import { buildQueue, levelOf, totalUsage } from './review';

/** What the daily reminder says, and on which days. */

/** Days planned ahead. Opening the app plans them again, so only a player who stays away this long stops hearing. */
export const REMINDER_DAYS = 14;

export interface ReminderDeck {
  id: string;
  cards: readonly DeckCard[];
  answerWith: AnswerWith;
  whole?: boolean;
}

export interface Reminder {
  at: number;
  title: string;
  body: string;
}

/**
 * The reminders for the coming days, as things stand now: one a day at
 * `time` (minutes after midnight), skipping days with nothing to play.
 */
export function planReminders(
  decks: readonly ReminderDeck[],
  limits: DailyLimits,
  time: number,
  now: number,
): Reminder[] {
  const reminders: Reminder[] = [];
  for (let day = 0; day <= REMINDER_DAYS; day++) {
    const date = new Date(now);
    date.setDate(date.getDate() + day);
    // Set on each day, so it stays at the same clock time across daylight saving.
    date.setHours(0, time, 0, 0);
    const at = date.getTime();
    if (at <= now) continue;
    const message = describe(decks, limits, at);
    if (message) reminders.push({ at, ...message });
    if (reminders.length === REMINDER_DAYS) break;
  }
  return reminders;
}

/** What there is to play at `at`, or null if nothing. */
function describe(decks: readonly ReminderDeck[], limits: DailyLimits, at: number) {
  const byLevel = new Map<string, ReminderDeck[]>();
  for (const deck of decks) {
    const level = levelOf(deck.id);
    const list = byLevel.get(level);
    if (list) list.push(deck);
    else byLevel.set(level, [deck]);
  }
  const levels = [...byLevel.values()];
  // Once a player starts any level, only remind about levels they have started so untouched
  // bundled languages don't trigger "New cards are waiting" after they've finished for the day.
  const started = levels.filter((group) => group.some((d) => d.cards.some((c) => c.srs !== undefined)));
  const active = started.length > 0 ? started : levels;

  let count = 0;
  let fresh = false;
  for (const group of active) {
    const play = playable(group, limits, at);
    count += play.due;
    fresh ||= play.fresh;
  }
  if (count > 0) {
    return { title: 'Time to review', body: count === 1 ? '1 card is due.' : `${count} cards are due.` };
  }
  return fresh ? { title: 'New cards are waiting', body: 'Take a few minutes to learn some new words.' } : null;
}

/** A level's due cards and whether it has new ones. A card in several decks counts once. */
function playable(decks: readonly ReminderDeck[], limits: DailyLimits, at: number) {
  const used = totalUsage(decks, at);
  const due = new Set<string>();
  let fresh = false;
  for (const { cards, answerWith } of decks) {
    for (const item of buildQueue(cards, { ...limits, answerWith, used }, at)) {
      if (item.fresh) fresh = true;
      else due.add(cards[item.cardIndex].id);
    }
  }
  // Each deck keeps to the limit on its own, but together they can't pass it either.
  return { due: Math.min(due.size, Math.max(0, limits.reviewsPerDay - used.total)), fresh };
}

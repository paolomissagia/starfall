import { describe, expect, it } from 'vitest';

import type { DeckCard } from './card';
import { planReminders, REMINDER_DAYS, type ReminderDeck } from './reminder';
import { reviewSchedule } from './schedule';

const NOW = new Date(2026, 5, 10, 12).getTime();
const NINE = 9 * 60;
const LIMITS = { newPerDay: 10, reviewsPerDay: 200 };

const card = (id: string, reviewedAt?: number): DeckCard => ({
  id,
  front: id,
  back: id,
  ...(reviewedAt && { srs: { back: reviewSchedule(undefined, false, reviewedAt) } }),
});
const deck = (cards: DeckCard[], whole = false, id = 'de/topic'): ReminderDeck => ({ id, cards, answerWith: 'back', whole });
const at = (day: number, hour = 9, minute = 0) => new Date(2026, 5, day, hour, minute).getTime();

describe('planReminders', () => {
  it('plans one a day at the chosen time, from the next time it comes', () => {
    const plan = planReminders([deck([card('a')])], LIMITS, NINE, NOW);
    expect(plan).toHaveLength(REMINDER_DAYS);
    expect(plan[0]).toMatchObject({ at: at(11), title: 'New cards are waiting' });
    expect(planReminders([deck([card('a')])], LIMITS, 18 * 60 + 30, NOW)[0].at).toBe(at(10, 18, 30));
  });

  it('counts the cards due that day, each once across decks', () => {
    const cards = () => [card('a', NOW), card('b', NOW)];
    const [first] = planReminders([deck(cards()), deck(cards(), true)], LIMITS, NINE, NOW);
    expect(first).toEqual({ at: at(11), title: 'Time to review', body: '2 cards are due.' });
  });

  it("keeps to the daily limit across a level's decks", () => {
    const decks = [deck([card('a', NOW)]), deck([card('b', NOW)])];
    const [first] = planReminders(decks, { newPerDay: 0, reviewsPerDay: 1 }, NINE, NOW);
    expect(first.body).toBe('1 card is due.');
  });

  it('gives each level its own limit', () => {
    const decks = [deck([card('a', NOW)]), deck([card('b', NOW)], false, 'es/topic')];
    const [first] = planReminders(decks, { newPerDay: 0, reviewsPerDay: 1 }, NINE, NOW);
    expect(first.body).toBe('2 cards are due.');
  });

  it('skips days with nothing to play', () => {
    expect(planReminders([deck([card('a')])], { newPerDay: 0, reviewsPerDay: 200 }, NINE, NOW)).toEqual([]);
    // Today's new card is used up, and there's no other to introduce.
    const morning = at(10, 7);
    const plan = planReminders([deck([card('a', morning)])], LIMITS, NINE, morning);
    expect(plan[0].at).toBe(at(11));
  });

  it('ignores untouched levels once the player has started another level', () => {
    const morning = at(10, 7);
    // The player finished today's limit in German; untouched Spanish must not trigger a reminder today.
    const decks = [deck([card('a', morning)]), deck([card('b')], false, 'es/topic')];
    const plan = planReminders(decks, { newPerDay: 1, reviewsPerDay: 200 }, NINE, morning);
    expect(plan[0]).toEqual({ at: at(11), title: 'Time to review', body: '1 card is due.' });
  });
});

import { DefaultScheduler, Rating } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';

import { DAY_MS, dayStart, isDue, nextDayStart, normalizeSchedule, reviewSchedule, type Schedule } from './schedule';

const at = (day: number, hour = 10, minute = 0) => new Date(2026, 0, day, hour, minute).getTime();
const days = (s: Schedule) => (s.due - s.last) / DAY_MS;

describe('reviewSchedule', () => {
  it('spaces a remembered card further apart each time, like the library itself', async () => {
    const reference = await DefaultScheduler();
    let card = reference.newCard({ now: new Date(at(1)) });
    let s: Schedule | undefined;
    let now = at(1);
    for (let i = 0; i < 5; i++) {
      card = reference.review({ card, grade: Rating.Good, now: new Date(now) }).card;
      const previous = s ? days(s) : 0;
      s = reviewSchedule(s, true, now);
      expect(days(s)).toBeGreaterThan(previous);
      expect(s.s).toBeCloseTo(card.stability, 6);
      expect(s.d).toBeCloseTo(card.difficulty, 6);
      now = s.due;
    }
    expect(days(s!)).toBeGreaterThan(200);
  });

  it('brings a forgotten card back the next study day, even a well-known one', () => {
    expect(reviewSchedule(undefined, false, at(1)).due).toBe(at(2, 4));
    let s = reviewSchedule(undefined, true, at(1));
    for (let i = 0; i < 6; i++) s = reviewSchedule(s, true, s.due);
    const forgotten = reviewSchedule(s, false, s.due);
    expect(forgotten.due).toBe(nextDayStart(s.due));
    expect(forgotten.log).toHaveLength(8);
  });

  it('survives the clock moving back, and does not trust a due date set by a wrong clock', () => {
    const s = reviewSchedule(undefined, true, at(400));
    expect(isDue(s, at(1))).toBe(true);
    const fixed = reviewSchedule(s, true, at(1));
    expect(fixed.last).toBe(at(1));
    expect(isDue(fixed, at(1))).toBe(false);
    expect(days(fixed)).toBeLessThan(60);
  });
});

describe('study day', () => {
  it('starts at 4 in the morning', () => {
    expect(dayStart(at(5, 3, 59))).toBe(at(4, 4));
    expect(dayStart(at(5, 4))).toBe(at(5, 4));
    expect(nextDayStart(at(5, 23))).toBe(at(6, 4));
    expect(nextDayStart(at(6, 1))).toBe(at(6, 4));
  });
});

describe('normalizeSchedule', () => {
  const good = reviewSchedule(reviewSchedule(undefined, false, at(1)), true, at(2));

  it('round-trips through JSON', () => {
    expect(normalizeSchedule(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });

  it('rebuilds a damaged state from the log', () => {
    for (const bad of [{ s: 0 }, { sf: null }, { d: 99 }, { due: 'soon' }]) {
      expect(normalizeSchedule({ ...good, ...bad })).toEqual(good);
    }
  });

  it('drops what cannot be rebuilt', () => {
    expect(normalizeSchedule({ ...good, s: -1, log: 'x' })).toBeUndefined();
    expect(normalizeSchedule('nope')).toBeUndefined();
    expect(normalizeSchedule(null)).toBeUndefined();
  });
});

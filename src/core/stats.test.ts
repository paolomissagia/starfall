import { describe, expect, it } from 'vitest';

import type { Card } from './card';
import { reviewSchedule, type Schedule } from './schedule';
import { cardStats, deckStats, describeStats } from './stats';

const at = (day: number) => new Date(2026, 0, day, 12).getTime();
const reviewed = (...results: [day: number, remembered: boolean][]) =>
  results.reduce<Schedule | undefined>((s, [day, remembered]) => reviewSchedule(s, remembered, at(day)), undefined);
const card = (srs?: Card['srs']): Card => ({ front: 'a', back: 'b', srs });

describe('card stats', () => {
  it('tells new, due and scheduled cards apart', () => {
    const missed = card({ back: reviewed([1, false]) });
    expect(cardStats(card(), 'back', at(1))).toEqual({ status: 'new', next: null, correct: 0, wrong: 0 });
    expect(cardStats(missed, 'back', at(1))).toMatchObject({ status: 'scheduled', correct: 0, wrong: 1 });
    expect(cardStats(missed, 'back', at(2))).toMatchObject({ status: 'due', next: null });
  });

  it('takes the status from the deck direction and counts reviews in both', () => {
    const c = card({ back: reviewed([1, true], [2, false]), front: reviewed([1, true]) });
    expect(cardStats(c, 'back', at(3))).toMatchObject({ status: 'due', correct: 2, wrong: 1 });
    const oneSide = card({ back: reviewed([1, false]) });
    expect(cardStats(oneSide, 'front', at(2))).toMatchObject({ status: 'new', wrong: 1 });
    expect(cardStats(oneSide, 'mixed', at(2)).status).toBe('due');
  });

  it('keeps a mixed card new until both sides have been reviewed', () => {
    const oneSide = card({ back: reviewed([1, true]) });
    expect(cardStats(oneSide, 'back', at(2)).status).toBe('scheduled');
    expect(cardStats(oneSide, 'mixed', at(2))).toMatchObject({ status: 'new', next: null, correct: 1 });
    const both = card({ back: reviewed([1, true]), front: reviewed([2, true]) });
    expect(cardStats(both, 'mixed', at(2)).status).toBe('scheduled');
  });

  it('waits until tomorrow when the other side was already reviewed today', () => {
    // Front is due on day 2, but back was just reviewed on day 2, so the card won't show again today.
    const both = card({ back: reviewed([2, true]), front: reviewed([1, false]) });
    expect(cardStats(both, 'mixed', at(2)).status).toBe('scheduled');
    expect(describeStats(cardStats(both, 'mixed', at(2)), at(2))).toContain('Next review tomorrow');
    expect(cardStats(both, 'mixed', at(3)).status).toBe('due');
  });

  it('describes a card', () => {
    const c = card({ back: reviewed([1, true], [2, false]) });
    const text = (x: Card, day: number) => describeStats(cardStats(x, 'back', at(day)), at(day));
    expect(text(card(), 1)).toBe('New');
    expect(text(c, 2)).toBe('Next review tomorrow · 1 correct · 1 wrong');
    expect(text(c, 3)).toBe('Due · 1 correct · 1 wrong');
  });

  it('adds up a deck', () => {
    const cards = [card(), card({ back: reviewed([1, false]) }), card({ back: reviewed([1, true], [2, false]) })];
    expect(deckStats(cards.map((c) => cardStats(c, 'back', at(2))))).toEqual({
      new: 1,
      due: 1,
      scheduled: 1,
      correct: 1,
      wrong: 2,
    });
  });
});

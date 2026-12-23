import { describe, expect, it } from 'vitest';

import type { Card } from './parser';
import { buildQueue, describeDay, NEW_PER_DAY, orient, otherAnswers, ReviewQueue, summarize } from './review';
import { nextDayStart, reviewSchedule, type Side } from './schedule';

const at = (day: number, hour = 10) => new Date(2026, 0, day, hour).getTime();
const deck = (n: number): Card[] => Array.from({ length: n }, (_, i) => ({ front: `f${i}`, back: `b${i}` }));

function review(cards: Card[], index: number, side: Side, ok: boolean, now: number): void {
  const card = cards[index];
  cards[index] = { ...card, srs: { ...card.srs, [side]: reviewSchedule(card.srs?.[side], ok, now) } };
}

describe('buildQueue', () => {
  it('introduces a limited number of new cards per day, counting those already done', () => {
    const cards = deck(30);
    expect(buildQueue(cards, 'back', at(1)).map((i) => i.cardIndex)).toEqual([...Array(NEW_PER_DAY).keys()]);
    for (let i = 0; i < 4; i++) review(cards, i, 'back', true, at(1));
    expect(buildQueue(cards, 'back', at(1))).toHaveLength(NEW_PER_DAY - 4);
    for (let i = 4; i < 10; i++) review(cards, i, 'back', true, at(1));
    expect(buildQueue(cards, 'back', at(1, 23))).toEqual([]);
    expect(buildQueue(cards, 'back', at(2))).toHaveLength(NEW_PER_DAY);
  });

  it('puts due cards first, longest overdue first', () => {
    const cards = deck(3);
    review(cards, 2, 'back', false, at(1));
    review(cards, 1, 'back', false, at(2));
    expect(buildQueue(cards, 'back', at(5)).map((i) => [i.cardIndex, i.fresh])).toEqual([
      [2, false],
      [1, false],
      [0, true],
    ]);
  });

  it('never shows both sides of a card on the same day', () => {
    const cards = deck(1);
    expect(buildQueue(cards, 'mixed', at(1))).toEqual([{ cardIndex: 0, side: 'back', fresh: true }]);
    review(cards, 0, 'back', false, at(1));
    expect(buildQueue(cards, 'mixed', at(1))).toEqual([]);
    review(cards, 0, 'front', false, at(1, 11));
    expect(buildQueue(cards, 'mixed', at(2))).toHaveLength(1);
  });

  it('keeps a schedule per side', () => {
    const cards = deck(1);
    review(cards, 0, 'back', true, at(1));
    expect(buildQueue(cards, 'front', at(2))).toEqual([{ cardIndex: 0, side: 'front', fresh: true }]);
    expect(buildQueue(cards, 'back', at(2))).toEqual([]);
  });

  it('skips exact duplicates of an earlier card', () => {
    const cards = [...deck(1), { front: 'F0 ', back: 'b0' }];
    expect(buildQueue(cards, 'back', at(1))).toHaveLength(1);
  });
});

describe('summarize', () => {
  it('says tomorrow while new cards or held-back sides remain', () => {
    const cards = deck(11);
    for (let i = 0; i < 10; i++) review(cards, i, 'back', true, at(1));
    expect(summarize(cards, 'back', at(1))).toEqual({ count: 0, fresh: 0, nextDay: nextDayStart(at(1)) });

    const one = deck(1);
    review(one, 0, 'back', true, at(1));
    expect(summarize(one, 'mixed', at(1)).nextDay).toBe(nextDayStart(at(1)));
  });

  it('otherwise gives the day the earliest card is due, when there is something to review', () => {
    const cards = deck(1);
    review(cards, 0, 'back', true, at(1));
    const { count, nextDay } = summarize(cards, 'back', at(1));
    expect(count).toBe(0);
    expect(describeDay(nextDay, at(1))).toMatch(/^in [45] days$/);
    expect(summarize(cards, 'back', nextDay).count).toBe(1);
    expect(buildQueue(cards, 'back', nextDay - 1)).toEqual([]);
  });
});

describe('otherAnswers', () => {
  it('lists answers of cards with the same prompt, on the side shown', () => {
    const cards = [
      { front: 'grande', back: 'big' },
      { front: 'gran', back: 'Big' },
      { front: 'gato', back: 'cat' },
    ];
    const items = (side: Side) => cards.map((_, cardIndex) => ({ cardIndex, side, fresh: true }));
    expect(otherAnswers(cards, items('front'))).toEqual([['gran'], ['grande'], []]);
    expect(otherAnswers(cards, items('back'))).toEqual([[], [], []]);
    expect(orient(cards[0], 'front')).toEqual({ front: 'big', back: 'grande' });
  });
});

describe('ReviewQueue', () => {
  it('brings a missed card back after three others, or at the end', () => {
    const q = new ReviewQueue(5);
    q.retry(q.next()!);
    expect([q.next(), q.next(), q.next(), q.next(), q.next()]).toEqual([1, 2, 3, 0, 4]);
    q.retry(4);
    expect(q.next()).toBe(4);
    expect(q.next()).toBeUndefined();
  });
});

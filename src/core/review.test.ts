import { describe, expect, it } from 'vitest';

import type { AnswerWith } from '../state/types';
import type { Card } from './card';
import {
  buildQueue as buildQueueWith,
  dailyUsage,
  describeDay,
  describeNext,
  describeToday,
  orient,
  otherAnswers,
  ReviewQueue,
  summarize as summarizeWith,
} from './review';
import { reviewSchedule, type Side } from './schedule';

const at = (day: number, hour = 10) => new Date(2026, 0, day, hour).getTime();
const deck = (n: number): Card[] => Array.from({ length: n }, (_, i) => ({ front: `f${i}`, back: `b${i}` }));

function review(cards: Card[], index: number, side: Side, ok: boolean, now: number): void {
  const card = cards[index];
  cards[index] = { ...card, srs: { ...card.srs, [side]: reviewSchedule(card.srs?.[side], ok, now) } };
}

const limits = (newPerDay = 10, reviewsPerDay = 200, answerWith: AnswerWith = 'back') => ({
  answerWith,
  newPerDay,
  reviewsPerDay,
});
// One deck on its own: only its own cards count towards the limits. Copied, as the tests change cards in place.
type Limits = ReturnType<typeof limits>;
const buildQueue = (cards: Card[], l: Limits, now: number) =>
  buildQueueWith(cards, { ...l, used: dailyUsage([...cards], now) }, now);
const summarize = (cards: Card[], l: Limits, now: number) =>
  summarizeWith(cards, { ...l, used: dailyUsage([...cards], now) }, now);
const indexes = (cards: Card[], settings: ReturnType<typeof limits>, now: number) =>
  buildQueue(cards, settings, now).map((i) => i.cardIndex);

describe('buildQueue', () => {
  it('introduces a limited number of new cards per day, counting those already done', () => {
    const cards = deck(30);
    const today = indexes(cards, limits(5), at(1));
    expect(today).toHaveLength(5);
    review(cards, today[0], 'back', true, at(1));
    review(cards, today[1], 'back', false, at(1));
    // The rest of the day's words stay the same after a break.
    expect(indexes(cards, limits(5), at(1, 23))).toEqual(today.slice(2));
    for (const i of today.slice(2)) review(cards, i, 'back', true, at(1));
    expect(buildQueue(cards, limits(5), at(1, 23))).toEqual([]);
    // Raising the limit gives more right away.
    expect(buildQueue(cards, limits(8), at(1, 23))).toHaveLength(3);
    expect(buildQueue(cards, limits(5), at(2)).filter((i) => i.fresh)).toHaveLength(5);
  });

  it('picks new cards at random from the whole deck, differently each day', () => {
    const cards = deck(1000);
    const days = [1, 2, 3, 4].map((d) => indexes(cards, limits(20), at(d)));
    for (const picked of days) {
      expect(new Set(picked).size).toBe(20);
      expect(picked).not.toEqual([...picked].sort((a, b) => a - b));
      expect(Math.max(...picked)).toBeGreaterThan(700);
      expect(Math.min(...picked)).toBeLessThan(300);
    }
    expect(new Set(days.flat()).size).toBeGreaterThan(60);
    // Every card gets a place of its own.
    expect(new Set(indexes(cards, limits(1000, 1000), at(1))).size).toBe(1000);
  });

  it('puts due cards first, longest overdue first, shuffled within a day', () => {
    const cards = deck(40);
    for (let i = 20; i < 40; i++) review(cards, i, 'back', false, at(2));
    for (let i = 0; i < 20; i++) review(cards, i, 'back', false, at(3));
    const queue = indexes([...cards, { front: 'new', back: 'neu' }], limits(), at(6));
    expect(queue.slice(0, 20).every((i) => i >= 20)).toBe(true);
    expect(queue.slice(20, 40).every((i) => i < 20)).toBe(true);
    expect(queue[40]).toBe(40);
    expect(queue.slice(0, 20)).not.toEqual([...Array(20).keys()].map((i) => i + 20));
  });

  it('caps reviews and new cards together, so a backlog holds back new cards', () => {
    const cards = deck(30);
    for (let i = 0; i < 12; i++) review(cards, i, 'back', false, at(1));
    const count = (settings: ReturnType<typeof limits>) => {
      const { count: total, fresh, over } = summarize(cards, settings, at(2));
      return { total, fresh, over };
    };
    expect(count(limits(10, 200))).toEqual({ total: 22, fresh: 10, over: 0 });
    expect(count(limits(10, 15))).toEqual({ total: 15, fresh: 3, over: 0 });
    expect(count(limits(10, 8))).toEqual({ total: 8, fresh: 0, over: 4 });
    for (const i of indexes(cards, limits(10, 8), at(2))) review(cards, i, 'back', true, at(2));
    expect(count(limits(10, 8))).toEqual({ total: 0, fresh: 0, over: 4 });
  });

  it('never shows both sides of a card on the same day', () => {
    const cards = deck(1);
    const mixed = limits(10, 200, 'mixed');
    expect(buildQueue(cards, mixed, at(1))).toHaveLength(1);
    review(cards, 0, 'back', false, at(1));
    expect(buildQueue(cards, mixed, at(1))).toEqual([]);
    review(cards, 0, 'front', false, at(1, 11));
    expect(buildQueue(cards, mixed, at(2))).toHaveLength(1);
  });

  it('starts mixed decks with both directions', () => {
    const sides = buildQueue(deck(100), limits(40, 200, 'mixed'), at(1)).map((i) => i.side);
    expect(new Set(sides)).toEqual(new Set(['back', 'front']));
  });

  it('keeps a schedule per side', () => {
    const cards = deck(1);
    review(cards, 0, 'back', true, at(1));
    expect(buildQueue(cards, limits(10, 200, 'front'), at(2))).toEqual([{ cardIndex: 0, side: 'front', fresh: true }]);
    expect(buildQueue(cards, limits(), at(2))).toEqual([]);
  });
});

describe('describeToday', () => {
  it('tells due cards from new ones', () => {
    const cards = deck(5);
    expect(describeToday(summarize(cards, limits(3), at(1)))).toBe('3 new');
    review(cards, 0, 'back', false, at(1));
    review(cards, 1, 'back', false, at(1));
    expect(describeToday(summarize(cards, limits(3), at(2)))).toBe('2 due · 3 new');
    expect(describeToday(summarize(cards, limits(0), at(2)))).toBe('2 due');
  });
});

describe('what comes next', () => {
  const next = (cards: Card[], settings: ReturnType<typeof limits>, now: number) =>
    describeNext(summarize(cards, settings, now), now);

  it('is tomorrow while new cards or held-back sides remain', () => {
    const cards = deck(11);
    for (const i of indexes(cards, limits(), at(1))) review(cards, i, 'back', true, at(1));
    expect(next(cards, limits(), at(1))).toBe('next cards tomorrow');

    const one = deck(1);
    review(one, 0, 'back', true, at(1));
    expect(next(one, limits(10, 200, 'mixed'), at(1))).toBe('next cards tomorrow');
  });

  it('is otherwise the day the earliest card is due, when there is something to review', () => {
    const cards = deck(2);
    review(cards, 0, 'back', true, at(1));
    const { count, nextDay } = summarize(cards, limits(0), at(1));
    expect(count).toBe(0);
    expect(describeDay(nextDay!, at(1))).toMatch(/^in [45] days$/);
    expect(summarize(cards, limits(0), nextDay!).count).toBe(1);
    expect(buildQueue(cards, limits(0), nextDay! - 1)).toEqual([]);
  });

  it('is nothing when new cards are turned off and none were started', () => {
    expect(next(deck(3), limits(0), at(1))).toBe('no more cards scheduled');
  });

  it('says when the daily limit holds back due cards', () => {
    const cards = deck(3);
    for (let i = 0; i < 3; i++) review(cards, i, 'back', false, at(1));
    review(cards, indexes(cards, limits(0, 1), at(2))[0], 'back', true, at(2));
    expect(next(cards, limits(0, 1), at(2))).toBe('daily limit reached, 2 more due');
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

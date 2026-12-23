import type { AnswerWith } from '../state/types';
import type { Card } from './parser';
import {
  DAY_MS,
  dayStart,
  introducedToday,
  isDue,
  nextDayStart,
  reviewedToday,
  type Side,
} from './schedule';

/** Which cards to review today, and in which order they fall. */

export const NEW_PER_DAY = 10;
/** Other cards shown before a missed one comes back. */
const RETRY_AFTER = 3;

export interface ReviewItem {
  cardIndex: number;
  side: Side;
  /** Never reviewed on this side before. */
  fresh: boolean;
}

export interface ReviewSummary {
  /** Cards to review now: those due plus today's new ones. */
  count: number;
  fresh: number;
  /** When nothing is left now, the start of the study day with the next cards. */
  nextDay: number;
}

const SIDES: Record<AnswerWith, readonly Side[]> = { back: ['back'], front: ['front'], mixed: ['back', 'front'] };

/**
 * Today's reviews: due cards first (longest overdue first), then new ones in
 * deck order, up to the daily limit. A card shows only one side per day, since
 * seeing one side gives away the other.
 */
export function buildQueue(cards: readonly Card[], answerWith: AnswerWith, now: number): ReviewItem[] {
  return plan(cards, answerWith, now).items;
}

export function summarize(cards: readonly Card[], answerWith: AnswerWith, now: number): ReviewSummary {
  const { items, moreTomorrow, earliestDue } = plan(cards, answerWith, now);
  const tomorrow = nextDayStart(now);
  return {
    count: items.length,
    fresh: items.filter((i) => i.fresh).length,
    nextDay: moreTomorrow ? tomorrow : Math.max(tomorrow, dayStart(earliestDue)),
  };
}

function plan(cards: readonly Card[], answerWith: AnswerWith, now: number) {
  const sides = SIDES[answerWith];
  const due: (ReviewItem & { due: number })[] = [];
  const unseen: ReviewItem[] = [];
  const pairs = new Set<string>();
  let introduced = 0;
  // Something is ready but held back until tomorrow (other side shown today, or over the limit).
  let moreTomorrow = false;
  let earliestDue = Infinity;

  cards.forEach((card, cardIndex) => {
    const pair = `${sameKey(card.front)}\0${sameKey(card.back)}`;
    const duplicate = pairs.has(pair);
    pairs.add(pair);

    const all = [card.srs?.back, card.srs?.front];
    for (const s of all) if (s && introducedToday(s, now)) introduced++;
    const seenToday = all.some((s) => s && reviewedToday(s, now));

    let best: (ReviewItem & { due: number }) | undefined;
    let fresh: ReviewItem | undefined;
    for (const side of sides) {
      const s = card.srs?.[side];
      if (!s) {
        if (!duplicate) fresh ??= { cardIndex, side, fresh: true };
      } else if (isDue(s, now)) {
        if (best) moreTomorrow = true;
        if (!best || s.due < best.due) best = { cardIndex, side, fresh: false, due: s.due };
      } else {
        earliestDue = Math.min(earliestDue, s.due);
      }
    }
    if (seenToday || best) {
      if (fresh || (seenToday && best)) moreTomorrow = true;
      if (best && !seenToday) due.push(best);
    } else if (fresh) {
      unseen.push(fresh);
    }
  });

  due.sort((a, b) => a.due - b.due);
  const room = Math.max(0, NEW_PER_DAY - introduced);
  if (unseen.length > room) moreTomorrow = true;
  const items: ReviewItem[] = [
    ...due.map(({ cardIndex, side, fresh }) => ({ cardIndex, side, fresh })),
    ...unseen.slice(0, room),
  ];
  return { items, moreTomorrow, earliestDue: Number.isFinite(earliestDue) ? earliestDue : now };
}

/** The card as it falls: the side shown is the front, the side to type is the back. */
export function orient(card: Card, side: Side): Card {
  return side === 'back' ? { front: card.front, back: card.back } : { front: card.back, back: card.front };
}

/**
 * For each oriented card, the answers of other cards in the deck with the same
 * prompt. Typing one of those is a right answer to the wrong card, not a sign
 * of having forgotten this one.
 */
export function otherAnswers(cards: readonly Card[], items: readonly ReviewItem[]): string[][] {
  const bySide = new Map<Side, Map<string, string[]>>();
  const answersFor = (side: Side) => {
    let map = bySide.get(side);
    if (!map) {
      map = new Map();
      for (const card of cards) {
        const { front, back } = orient(card, side);
        const key = sameKey(front);
        const list = map.get(key);
        if (list) list.push(back);
        else map.set(key, [back]);
      }
      bySide.set(side, map);
    }
    return map;
  };
  return items.map(({ cardIndex, side }) => {
    const { front, back } = orient(cards[cardIndex], side);
    return (answersFor(side).get(sameKey(front)) ?? []).filter((a) => a !== back);
  });
}

function sameKey(text: string): string {
  return text.trim().toLowerCase();
}

/** "tomorrow", or "in 5 days", counted in study days. */
export function describeDay(day: number, now: number): string {
  const days = Math.round((dayStart(day) - dayStart(now)) / DAY_MS);
  return days <= 1 ? 'tomorrow' : `in ${days} days`;
}

/** Hands out the session's cards in order; a missed card returns until it's typed from memory. */
export class ReviewQueue {
  private readonly waiting: number[];

  constructor(size: number) {
    this.waiting = Array.from({ length: size }, (_, i) => i);
  }

  get length(): number {
    return this.waiting.length;
  }

  next(): number | undefined {
    return this.waiting.shift();
  }

  retry(index: number): void {
    this.waiting.splice(RETRY_AFTER, 0, index);
  }
}

import type { AnswerWith, DailyLimits } from '../state/types';
import type { Card } from './card';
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

/** Other cards shown before a missed one comes back. */
const RETRY_AFTER = 3;

export interface ReviewItem {
  cardIndex: number;
  side: Side;
  /** Never reviewed on this side before. */
  fresh: boolean;
}

export interface ReviewSummary {
  /** Cards to play now: those due plus today's new ones. */
  count: number;
  fresh: number;
  /** Cards due today but over the daily review limit. */
  over: number;
  /** Start of the study day after today with the next cards, or null if none will come (new cards turned off). */
  nextDay: number | null;
}

/** Cards already done today. `total` includes the new ones. */
export interface DailyUsage {
  fresh: number;
  total: number;
}

export interface PlanSettings extends DailyLimits {
  answerWith: AnswerWith;
  /** Today's usage across the level's decks, which share the limits. */
  used: DailyUsage;
}

/** The sides a deck asks for, by its direction. */
export const SIDES: Record<AnswerWith, readonly Side[]> = { back: ['back'], front: ['front'], mixed: ['back', 'front'] };

/**
 * Today's reviews: due cards first (longest overdue first, shuffled within a
 * day), then new ones picked at random from the whole deck. A card shows only
 * one side per day, since seeing one side gives away the other.
 *
 * There are two daily limits, as in Anki: one for new cards, and one for all
 * cards, so new ones wait while there's a backlog. Each level has its own,
 * shared by its decks. The shuffle is fixed for the day: stopping and
 * continuing later gives the same words.
 */
export function buildQueue(cards: readonly Card[], settings: PlanSettings, now: number): ReviewItem[] {
  return plan(cards, settings, now).items;
}

export function summarize(cards: readonly Card[], settings: PlanSettings, now: number): ReviewSummary {
  const { items, over, moreTomorrow, earliestDue } = plan(cards, settings, now);
  const tomorrow = nextDayStart(now);
  const later = earliestDue === Infinity ? null : Math.max(tomorrow, dayStart(earliestDue));
  return {
    count: items.length,
    fresh: items.filter((i) => i.fresh).length,
    over,
    nextDay: moreTomorrow ? tomorrow : later,
  };
}

function daySeed(now: number): number {
  const d = new Date(dayStart(now));
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

function plan(cards: readonly Card[], { answerWith, newPerDay, reviewsPerDay, used }: PlanSettings, now: number) {
  const sides = SIDES[answerWith];
  const seed = daySeed(now);
  const due: { item: ReviewItem; day: number; rank: number }[] = [];
  const unseen: { item: ReviewItem; rank: number }[] = [];
  // Held back until tomorrow because the card's other side is shown today.
  let dueWaiting = false;
  let freshWaiting = false;
  let earliestDue = Infinity;

  cards.forEach((card, cardIndex) => {
    const seenToday = [card.srs?.back, card.srs?.front].some((s) => s && reviewedToday(s, now));
    const rank = shuffleRank(cardIndex, seed);
    const dueSides: { side: Side; due: number }[] = [];
    const freshSides: Side[] = [];
    for (const side of sides) {
      const s = card.srs?.[side];
      if (!s) {
        freshSides.push(side);
      } else if (isDue(s, now)) {
        dueSides.push({ side, due: s.due });
      } else {
        earliestDue = Math.min(earliestDue, s.due);
      }
    }
    dueSides.sort((a, b) => a.due - b.due);

    if (seenToday) {
      dueWaiting ||= dueSides.length > 0;
      freshWaiting ||= freshSides.length > 0;
    } else if (dueSides.length > 0) {
      const [first] = dueSides;
      due.push({ item: { cardIndex, side: first.side, fresh: false }, day: dayStart(first.due), rank });
      dueWaiting ||= dueSides.length > 1;
      freshWaiting ||= freshSides.length > 0;
    } else if (freshSides.length > 0) {
      unseen.push({ item: { cardIndex, side: freshSides[rank % freshSides.length], fresh: true }, rank });
      freshWaiting ||= freshSides.length > 1;
    }
  });

  due.sort((a, b) => a.day - b.day || a.rank - b.rank);
  unseen.sort((a, b) => a.rank - b.rank);
  const room = Math.max(0, reviewsPerDay - used.total);
  const dueNow = due.slice(0, room);
  const newNow = unseen.slice(0, Math.max(0, Math.min(newPerDay - used.fresh, room - dueNow.length)));
  const over = due.length - dueNow.length;
  return {
    items: [...dueNow, ...newNow].map(({ item }) => item),
    over,
    moreTomorrow:
      over > 0 || dueWaiting || (newPerDay > 0 && (freshWaiting || unseen.length > newNow.length)),
    earliestDue,
  };
}

// Decks are only replaced, never changed in place, so each version is counted once per study day.
// A small per-version Map lets future-day reminder planning share the cache without evicting today.
const usageCache = new WeakMap<readonly Card[], Map<number, DailyUsage>>();

/** How many of a deck's cards were done today, each side counted separately. */
export function dailyUsage(cards: readonly Card[], now: number): DailyUsage {
  const day = dayStart(now);
  let byDay = usageCache.get(cards);
  const cached = byDay?.get(day);
  if (cached) return cached;
  const usage = { fresh: 0, total: 0 };
  for (const { srs } of cards) {
    for (const s of [srs?.back, srs?.front]) {
      if (!s) continue;
      const introduced = introducedToday(s, now);
      if (introduced) usage.fresh++;
      if (introduced || reviewedToday(s, now)) usage.total++;
    }
  }
  if (!byDay) {
    byDay = new Map();
    usageCache.set(cards, byDay);
  } else if (byDay.size >= 20) {
    byDay.clear();
  }
  byDay.set(day, usage);
  return usage;
}

/** The level a deck belongs to: the first part of its id. */
export function levelOf(deckId: string): string {
  return deckId.split('/')[0];
}

/** Today's usage across a level's decks, which share the daily limits. */
export function totalUsage(decks: readonly { cards: readonly Card[]; whole?: boolean }[], now: number): DailyUsage {
  const total = { fresh: 0, total: 0 };
  for (const { cards, whole } of decks) {
    // Its cards are counted in the level's other decks.
    if (whole) continue;
    const usage = dailyUsage(cards, now);
    total.fresh += usage.fresh;
    total.total += usage.total;
  }
  return total;
}

/** A card's place in the day's random order (murmur3's integer mixer): no two cards get the same one. */
function shuffleRank(cardIndex: number, seed: number): number {
  return mix(cardIndex + mix(seed));
}

function mix(n: number): number {
  let h = n | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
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

/** Today's cards, for example "4 due · 10 new". A new card isn't called a review: it was never seen before. */
export function describeToday({ count, fresh }: ReviewSummary): string {
  const due = count - fresh;
  return [due > 0 && `${due} due`, fresh > 0 && `${fresh} new`].filter(Boolean).join(' · ');
}

/** What follows once nothing is left today, e.g. "next cards tomorrow". */
export function describeNext({ over, nextDay }: ReviewSummary, now: number): string {
  if (over > 0) return `daily limit reached, ${over} more due`;
  return nextDay === null ? 'no more cards scheduled' : `next cards ${describeDay(nextDay, now)}`;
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

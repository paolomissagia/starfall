import type { AnswerWith } from '../state/types';
import type { Card } from './parser';
import { describeDay, SIDES } from './review';
import { isDue, type Schedule } from './schedule';

/** `new` has never been reviewed, `due` can be reviewed today, `scheduled` comes back later. */
export type CardStatus = 'new' | 'due' | 'scheduled';

export interface ReviewCounts {
  correct: number;
  wrong: number;
}

export interface CardStats extends ReviewCounts {
  status: CardStatus;
  /** When a scheduled card comes back; null otherwise. */
  next: number | null;
}

export interface DeckStats extends ReviewCounts, Record<CardStatus, number> {}

/** Stats for some of a card's schedules. Counts are graded reviews: the first try each day. */
export function scheduleStats(schedules: readonly (Schedule | undefined)[], now: number): CardStats {
  const seen = schedules.filter((s) => s !== undefined);
  const grades = seen.flatMap((s) => s.log.map(([, grade]) => grade));
  // A grade of 1 is "Again", the only wrong one.
  const wrong = grades.filter((g) => g === 1).length;
  const counts = { correct: grades.length - wrong, wrong };
  if (seen.length === 0) return { ...counts, status: 'new', next: null };
  if (seen.some((s) => isDue(s, now))) return { ...counts, status: 'due', next: null };
  return { ...counts, status: 'scheduled', next: Math.min(...seen.map((s) => s.due)) };
}

/** A card's status in the direction the deck is set to, with its reviews in both directions. */
export function cardStats({ srs }: Card, answerWith: AnswerWith, now: number): CardStats {
  const { status, next } = scheduleStats(SIDES[answerWith].map((side) => srs?.[side]), now);
  const { correct, wrong } = scheduleStats([srs?.back, srs?.front], now);
  return { correct, wrong, status, next };
}

export function deckStats(cards: readonly CardStats[]): DeckStats {
  const total: DeckStats = { new: 0, due: 0, scheduled: 0, correct: 0, wrong: 0 };
  for (const c of cards) {
    total[c.status]++;
    total.correct += c.correct;
    total.wrong += c.wrong;
  }
  return total;
}

/** For example "Due · 3 correct · 1 wrong". */
export function describeStats({ status, next, correct, wrong }: CardStats, now: number): string {
  const when = status === 'new' ? 'New' : next === null ? 'Due' : `Next review ${describeDay(next, now)}`;
  return correct + wrong === 0 ? when : `${when} · ${correct} correct · ${wrong} wrong`;
}

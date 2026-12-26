import type { AnswerWith } from '../state/types';
import type { Card } from './card';
import { describeDay, SIDES } from './review';
import { isDue, nextDayStart, reviewedToday } from './schedule';

/** `new` has a side that was never reviewed, `due` can be reviewed today, `scheduled` comes back later. */
type CardStatus = 'new' | 'due' | 'scheduled';

interface ReviewCounts {
  correct: number;
  wrong: number;
}

export interface CardStats extends ReviewCounts {
  status: CardStatus;
  /** When a scheduled card comes back; null otherwise. */
  next: number | null;
}

export interface DeckStats extends ReviewCounts, Record<CardStatus, number> {}

/**
 * A card's status in the direction the deck is set to. In a mixed deck it stays
 * new until both sides have been reviewed, unless one is due. Counts are graded
 * reviews (the first try each day) in both directions.
 */
export function cardStats({ srs }: Card, answerWith: AnswerWith, now: number): CardStats {
  const grades = [srs?.back, srs?.front].flatMap((s) => s?.log.map(([, grade]) => grade) ?? []);
  // A grade of 1 is "Again", the only wrong one.
  const wrong = grades.filter((g) => g === 1).length;
  const counts = { correct: grades.length - wrong, wrong };

  const sides = SIDES[answerWith].map((side) => srs?.[side]);
  const seen = sides.filter((s) => s !== undefined);
  const seenToday = [srs?.back, srs?.front].some((s) => s && reviewedToday(s, now));
  const hasDue = seen.some((s) => isDue(s, now));
  // Reviewing one side today holds the other side back until tomorrow, so it isn't due today.
  if (hasDue && !seenToday) return { ...counts, status: 'due', next: null };
  if (seen.length < sides.length) return { ...counts, status: 'new', next: null };
  if (hasDue) return { ...counts, status: 'scheduled', next: nextDayStart(now) };
  return { ...counts, status: 'scheduled', next: Math.min(...seen.map((s) => s.due)) };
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

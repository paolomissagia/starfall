import { dateChrono, defineScheduler, Rating, State } from 'ts-fsrs';
import { schedulerDesiredRetentionMiddleware, schedulerMaximumIntervalMiddleware } from 'ts-fsrs/middlewares';
import { FSRS7_DEFAULT_WEIGHTS, FSRS7Model } from 'ts-fsrs/models/fsrs-7';

/**
 * When a card should come back, using FSRS-7 (the ts-fsrs library).
 *
 * Reviews are graded in two ways only: remembered ("Good") or forgotten
 * ("Again"). A card is graded at most once per study day; repeats later in the
 * same session are practice and never reach the scheduler.
 */

const AGAIN = 1;
const GOOD = 3;
type Grade = typeof AGAIN | typeof GOOD;

/** The side the player types. Each side of a card is a separate memory with its own schedule. */
export type Side = 'back' | 'front';

/** Stored with each card. Times are epoch milliseconds. */
export interface Schedule {
  due: number;
  last: number;
  /** FSRS-7 memory state: stability, fast stability and difficulty. */
  s: number;
  sf: number;
  d: number;
  /** Every graded review, oldest first: enough to rebuild the state or tune FSRS to the player. */
  log: [time: number, grade: Grade][];
}

/** Share of cards the player should still remember when they come due. */
const RETENTION = 0.9;
const MAX_INTERVAL_DAYS = 36_500;
/** The study day starts at 4 in the morning, so a late evening counts as one day. */
const DAY_START_HOUR = 4;
export const DAY_MS = 86_400_000;

const scheduler = defineScheduler({ model: FSRS7Model, chrono: dateChrono })
  .use(schedulerDesiredRetentionMiddleware, schedulerMaximumIntervalMiddleware)
  .create({
    config: {
      weights: FSRS7_DEFAULT_WEIGHTS,
      fractionalDays: true,
      desiredRetention: RETENTION,
      maximumInterval: MAX_INTERVAL_DAYS,
    },
  });

/** How the library marks a card that has been reviewed. Without it, saved memory is silently ignored. */
const REVIEWED = { state: State.Review, scheduleStatus: 'review' } as const;

/** Start of the study day that `now` belongs to, in local time. */
export function dayStart(now: number): number {
  const d = new Date(now);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  return d.getTime();
}

/** Start of the following study day. Goes through the calendar, as a day isn't always 24 hours. */
export function nextDayStart(now: number): number {
  const d = new Date(dayStart(now));
  d.setDate(d.getDate() + 1);
  return d.getTime();
}

export function reviewSchedule(previous: Schedule | undefined, remembered: boolean, now: number): Schedule {
  const at = new Date(now);
  const card = previous
    ? {
        ...REVIEWED,
        stability: previous.s,
        stabilityFast: previous.sf,
        difficulty: previous.d,
        dueAt: new Date(previous.due),
        // The library rejects a last review in the future (the device clock moved back).
        lastReviewAt: new Date(Math.min(previous.last, now)),
      }
    : scheduler.newCard({ now: at });
  const next = scheduler.review({ card, grade: remembered ? Rating.Good : Rating.Again, now: at }).card;
  const tomorrow = nextDayStart(now);
  return {
    // Forgotten cards always come back the next day, however well known they were before.
    due: remembered ? Math.max(next.dueAt.getTime(), tomorrow) : tomorrow,
    last: now,
    s: next.stability,
    sf: next.stabilityFast,
    d: next.difficulty,
    log: [...(previous?.log ?? []), [now, remembered ? GOOD : AGAIN]],
  };
}

/** The last review is in the future: the clock was wrong then (or is now), so its due date can't be trusted. */
function clockWasWrong(s: Schedule, now: number): boolean {
  return s.last > now + DAY_MS;
}

/** Whether the card is due at any point in the current study day. */
export function isDue(s: Schedule, now: number): boolean {
  return s.due < nextDayStart(now) || clockWasWrong(s, now);
}

export function reviewedToday(s: Schedule, now: number): boolean {
  return s.last >= dayStart(now) && !clockWasWrong(s, now);
}

export function introducedToday(s: Schedule, now: number): boolean {
  const first = s.log[0]?.[0] ?? s.last;
  return first >= dayStart(now) && first < nextDayStart(now);
}

/** Reads a stored schedule. A damaged state is rebuilt from the review log when there is one. */
export function normalizeSchedule(value: unknown): Schedule | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const v = value as Record<string, unknown>;
  const log = (Array.isArray(v.log) ? v.log : [])
    .filter((e): e is Schedule['log'][number] => Array.isArray(e) && isTime(e[0]) && (e[1] === AGAIN || e[1] === GOOD))
    .map(([time, grade]): Schedule['log'][number] => [time, grade]);
  const { due, last, s, sf, d } = v;
  // The library throws on a stability of zero or less.
  if (isTime(due) && isTime(last) && isPositive(s) && isPositive(sf) && isPositive(d) && d >= 1 && d <= 10) {
    return { due, last, s, sf, d, log };
  }
  return log.reduce<Schedule | undefined>((acc, [time, grade]) => reviewSchedule(acc, grade === GOOD, time), undefined);
}

function isPositive(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

function isTime(v: unknown): v is number {
  // The largest time a Date can hold.
  return isPositive(v) && v <= 8.64e15;
}

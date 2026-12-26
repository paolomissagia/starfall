import { Article } from '../ui/Article';

const SECTIONS: [string, string][] = [
  [
    'The idea',
    'You remember a word longer each time you recall it. Starfall brings each card back just before you’re likely to forget it, so you spend your time on the words that need it.',
  ],
  [
    'New, due and scheduled',
    'New: you haven’t reviewed the card yet.\nDue: it’s time to review it, today or since an earlier day.\nScheduled: you’ve reviewed it, and it comes back on a later day.',
  ],
  [
    'Remembered or forgotten',
    'You don’t rate cards yourself. A card counts as remembered if you type the answer right on the first try before the rock lands. It counts as forgotten if you answer wrong, tap the rock to see the answer, or let it land.',
  ],
  [
    'When you remember a card',
    'The wait gets longer each time. A card you always remember comes back after about 5 days, then a month, then three months. The exact wait depends on that card’s history.',
  ],
  [
    'When you forget a card',
    'It returns a few cards later until you type it from memory, and again the next day. After that the waits grow again, starting shorter than before.',
  ],
  [
    'Only the first try each day counts',
    'Repeats on the same day are practice. They don’t change when a card comes back or its correct and wrong counts. A new day starts at 4 in the morning.',
  ],
  [
    'What you see each day',
    'Due cards come first, the longest overdue at the front, then new cards picked at random. The daily limits in Settings apply to each level separately, and a level’s topics share them. If you miss a few days nothing is lost: due cards wait for you.',
  ],
  [
    'Both directions',
    'Italian to German and German to Italian are remembered separately, so each direction has its own schedule. With Mixed, a card falls in only one direction a day, and stays new until you’ve reviewed both.',
  ],
  [
    'Topics and whole levels',
    'A level’s deck and its topics hold the same cards. A review in one counts in the other.',
  ],
  [
    'The method',
    'The waits are calculated with FSRS, an open method also available in Anki. It estimates how well you know each card and picks the day when you’d still have about a 90% chance of remembering it.',
  ],
];

/** Explains how cards are graded and when they come back. Keep in step with core/schedule.ts and core/review.ts. */
export default function Reviews() {
  return <Article title="How reviews work" sections={SECTIONS} />;
}

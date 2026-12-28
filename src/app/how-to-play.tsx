import { RULES } from '../game/engine';
import { Article } from '../ui/Article';

const { lives, wordPoints, speedPoints, secondTryPoints, wrongGuessPoints, peekShare, lifePoints, streakBonus, streakSteps } = RULES;

const SECTIONS: [string, string][] = [
  [
    'The game',
    'Every word of the deck falls once, in a random order. Type the translation before it lands and press Enter. If you take too long, the next words start falling too, and you can type them in any order. They fall faster and faster.',
  ],
  [
    'Difficulty',
    'Easy, Medium or Hard sets how fast the words fall. You choose it on a deck’s page, and it stays for every deck until you change it. Each has its own best score.',
  ],
  [
    'Lives',
    `You have ${lives} lives. A word that lands costs one, and you type its answer to go on. The run ends when you’ve played every word or have no lives left.`,
  ],
  [
    'Points',
    `A word is worth ${wordPoints} points, plus up to ${speedPoints} for speed. Each word in a row adds ${Math.round(streakBonus * 100)}%, up to ${Math.round(streakBonus * streakSteps * 100)}%. Finish the deck and every life left is worth ${lifePoints} more.`,
  ],
  [
    'Mistakes',
    `A wrong answer ends your streak, and the word is then worth only ${secondTryPoints} points. It keeps falling, so you can try again. With several words on screen, you lose ${wrongGuessPoints} points instead.`,
  ],
  ['Don’t know a word?', `Tap it to see the answer for a moment, then type it. That ends your streak, and the word is worth ${Math.round(peekShare * 100)}% of its points. It keeps falling while you look.`],
  [
    'Type it exactly',
    'Capitals, accents and punctuation count: if the word on the rock ends with a question mark, so does the answer. Text in (parentheses) is only a tip. You never type it.',
  ],
  ['Pausing', 'You can pause at any time, but the words on screen are hidden, and then earn no points for speed.'],
];

/** Explains the rules, with the numbers from the engine. */
export default function HowToPlay() {
  return <Article title="How to play" sections={SECTIONS} />;
}

import type { Card } from './card';
import type { ReviewItem } from './review';
import type { Side } from './schedule';

/** Which words are spoken during a game, and when. The voices are in audio/speech.ts. */

/** What a deck says aloud: the side in the language being learned. */
export interface Speech {
  /** Two-letter code. Android refuses a region here ("de-DE") and reads the word in the phone's language. */
  language: string;
  side: Side;
}

/** The word to say for a card in the game. */
export interface SpokenWord {
  text: string;
  /** It's the answer, so it can't be said while the player still has to type it. */
  isAnswer: boolean;
}

export function spokenWords(cards: readonly Card[], items: readonly ReviewItem[], speech: Speech): SpokenWord[] {
  return items.map(({ cardIndex, side }) => ({
    text: speakable(cards[cardIndex][speech.side]),
    isAnswer: side === speech.side,
  }));
}

/** Leaves out text in parentheses: it's context, not part of the word. */
export function speakable(text: string): string {
  let out = text;
  // Innermost first, so nested parentheses go too.
  for (let before = ''; before !== out; ) {
    before = out;
    out = out.replace(/\([^()]*\)/g, ' ');
  }
  return out.replace(/\s+/g, ' ').trim();
}

export type SpeechMoment = 'appear' | 'correct' | 'wrong' | 'impact' | 'peek';

/**
 * A falling word is said as it appears; an answer only once it's been typed or
 * shown. The game says it at the first of these moments only.
 */
export function speaksAt(moment: SpeechMoment, isAnswer: boolean): boolean {
  if (moment === 'wrong') return false;
  if (moment === 'impact') return true;
  return isAnswer === (moment !== 'appear');
}

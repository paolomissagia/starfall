import type { Card } from './card';
import { speakable } from './speech';

/** What a run is made of: every card of the deck once, in a random order. */

/** A shuffled copy. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * For each card, the answers of other cards with the same prompt. Typing one of those is a right
 * answer to the wrong card, not a mistake. Imported decks often have such synonyms. Tips don't count:
 * "fahren" is right for "andare", even with an "andare (con un mezzo)" in the deck.
 */
export function otherAnswers(cards: readonly Card[]): string[][] {
  const byPrompt = new Map<string, string[]>();
  const key = (card: Card) => (speakable(card.front) || card.front).toLowerCase();
  for (const card of cards) byPrompt.set(key(card), [...(byPrompt.get(key(card)) ?? []), card.back]);
  return cards.map((card) => byPrompt.get(key(card))!.filter((back) => back !== card.back));
}

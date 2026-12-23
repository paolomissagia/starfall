import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

import { summarize, type ReviewSummary } from '../core/review';
import type { Deck } from '../state/types';

/**
 * What a deck has to review now. Recounted when the screen gains focus, when
 * the deck changes while it's focused, and when the app returns to the
 * foreground (it may be another day). Screens under the game don't recount,
 * as every graded card changes the deck.
 */
export function useReviewSummary(deck: Deck): ReviewSummary & { now: number } {
  const { cards } = deck;
  const { answerWith } = deck.settings;
  const [summary, setSummary] = useState(() => count(cards, answerWith));
  useFocusEffect(
    useCallback(() => {
      const update = () => setSummary(count(cards, answerWith));
      update();
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') update();
      });
      return () => sub.remove();
    }, [cards, answerWith]),
  );
  return summary;
}

function count(cards: Deck['cards'], answerWith: Deck['settings']['answerWith']) {
  const now = Date.now();
  return { ...summarize(cards, answerWith, now), now };
}

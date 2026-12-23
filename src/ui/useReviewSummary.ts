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
  const { cards, settings } = deck;
  const [summary, setSummary] = useState(() => count(cards, settings));
  useFocusEffect(
    useCallback(() => {
      const update = () => setSummary(count(cards, settings));
      update();
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') update();
      });
      return () => sub.remove();
    }, [cards, settings]),
  );
  return summary;
}

function count(cards: Deck['cards'], settings: Deck['settings']) {
  const now = Date.now();
  return { ...summarize(cards, settings, now), now };
}

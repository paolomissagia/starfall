import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import type { Card } from '../../core/parser';
import { buildQueue, orient, otherAnswers, type ReviewItem } from '../../core/review';
import Game from '../../game/Game';
import type { GameResult, ReviewOptions } from '../../game/engine';
import { findDeck, finishRun, getState, recordReview, useStore } from '../../state/store';
import type { AnswerWith, Deck } from '../../state/types';

/**
 * /play/:id              full deck
 * /play/:id?mode=review  the cards scheduled for today
 * /play/:id?mode=missed  only the cards missed in the last run
 * /play/:id?mode=repeat  the same cards as the last run (replaying a practice run)
 */
export default function Play() {
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const deck = useStore((s) => findDeck(s, id));
  if (!deck) return <Redirect href="/" />;
  return <Run key={`${deck.id}?${mode ?? ''}`} deck={deck} mode={mode} />;
}

interface RunPlan {
  cards: Card[];
  answerWith: AnswerWith;
  practice: boolean;
  /** Review runs: which deck card and side each of `cards` is. */
  items?: ReviewItem[];
  review?: ReviewOptions;
}

function Run({ deck, mode }: { deck: Deck; mode?: string }) {
  // Decided once per visit: later store updates (a graded card, a new best) mustn't change the run.
  const [run] = useState(() => planRun(deck, mode));
  if (run.cards.length === 0) return <Redirect href={`/deck/${deck.id}`} />;

  const { cards, answerWith, practice, items, review } = run;
  const onGraded = (index: number, remembered: boolean) => {
    const item = items?.[index];
    if (item) recordReview(deck.id, item.cardIndex, item.side, remembered);
  };
  const onOver = (result: GameResult) => {
    finishRun({ deckId: deck.id, practice, review: !!review, cards, answerWith, result });
    router.replace('/results');
  };

  return (
    <Game
      cards={cards}
      settings={{ ...deck.settings, answerWith }}
      review={review}
      onGraded={onGraded}
      onOver={onOver}
    />
  );
}

function planRun(deck: Deck, mode: string | undefined): RunPlan {
  const { answerWith } = deck.settings;
  if (mode === 'review') {
    const items = buildQueue(deck.cards, answerWith, Date.now());
    return {
      cards: items.map((i) => orient(deck.cards[i.cardIndex], i.side)),
      answerWith: 'back',
      practice: false,
      items,
      review: { otherAnswers: otherAnswers(deck.cards, items) },
    };
  }
  const last = getState().lastRun;
  if (last?.deckId === deck.id) {
    // The last run's own direction: cards from a review are already turned.
    const direction = last.answerWith ?? answerWith;
    if (mode === 'missed' && last.result.missed.length) {
      return { cards: unique(last.result.missed.map((m) => m.card)), answerWith: direction, practice: true };
    }
    if (mode === 'repeat') return { cards: last.cards, answerWith: direction, practice: last.practice };
  }
  return { cards: deck.cards, answerWith, practice: false };
}

function unique(cards: Card[]): Card[] {
  return [...new Set(cards)];
}

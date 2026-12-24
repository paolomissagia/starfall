import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { buildQueue, orient, otherAnswers } from '../../core/review';
import Game from '../../game/Game';
import type { GameResult } from '../../game/engine';
import { findDeck, finishRun, planSettings, recordReview, useStore } from '../../state/store';
import type { Deck } from '../../state/types';

/** /play/:id reviews the deck's cards for today. */
export default function Play() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deck = useStore((s) => findDeck(s, id));
  if (!deck) return <Redirect href="/" />;
  return <Review key={deck.id} deck={deck} />;
}

function Review({ deck }: { deck: Deck }) {
  const ignoreCase = useStore((s) => s.settings.ignoreCase);
  // Decided once per visit: every graded card updates the deck, which mustn't change the run.
  const [{ items, cards, others }] = useState(() => {
    const now = Date.now();
    const queue = buildQueue(deck.cards, planSettings(deck, now), now);
    return {
      items: queue,
      cards: queue.map((i) => orient(deck.cards[i.cardIndex], i.side)),
      others: otherAnswers(deck.cards, queue),
    };
  });
  if (items.length === 0) return <Redirect href={`/deck/${deck.id}`} />;

  const onGraded = (index: number, remembered: boolean) => {
    const { cardIndex, side } = items[index];
    recordReview(deck.id, cardIndex, side, remembered);
  };
  const onOver = (result: GameResult) => {
    finishRun({ deckId: deck.id, result });
    router.replace('/results');
  };

  return (
    <Game cards={cards} otherAnswers={others} ignoreCase={ignoreCase} onGraded={onGraded} onOver={onOver} />
  );
}

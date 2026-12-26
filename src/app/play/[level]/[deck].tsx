import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { buildQueue, orient, otherAnswers } from '../../../core/review';
import { spokenWords } from '../../../core/speech';
import Game from '../../../game/Game';
import type { GameResult } from '../../../game/engine';
import { findDeck, finishRun, planSettings, recordReview, rememberDeck, useStore } from '../../../state/store';
import type { Deck } from '../../../state/types';
import { goBack } from '../../../ui/kit';

/** /play/:level/:deck reviews the deck's cards for today. */
export default function Play() {
  const params = useLocalSearchParams<{ level: string; deck: string }>();
  const deck = useStore((s) => findDeck(s, `${params.level}/${params.deck}`));
  if (!deck) return <Redirect href="/" />;
  return <Review key={deck.id} deck={deck} />;
}

function Review({ deck }: { deck: Deck }) {
  const ignoreCase = useStore((s) => s.settings.ignoreCase);
  // Decided once per visit: every graded card updates the deck, which mustn't change the run.
  const [{ items, cards, others, speech }] = useState(() => {
    const now = Date.now();
    const queue = buildQueue(deck.cards, planSettings(deck, now), now);
    return {
      items: queue,
      cards: queue.map((i) => orient(deck.cards[i.cardIndex], i.side)),
      others: otherAnswers(deck.cards, queue),
      speech: { language: deck.speech.language, words: spokenWords(deck.cards, queue, deck.speech) },
    };
  });

  useEffect(() => {
    if (items.length > 0) rememberDeck(deck.id);
  }, [deck.id, items.length]);

  if (items.length === 0) return <Redirect href={`/deck/${deck.id}`} />;

  const onGraded = (index: number, remembered: boolean) => {
    const { cardIndex, side } = items[index];
    recordReview(deck.cards[cardIndex].id, side, remembered);
  };
  const onOver = (result: GameResult) => {
    // Ended before any card was graded: there is nothing to show.
    if (result.graded === 0) return goBack();
    finishRun({ deckId: deck.id, result, spokenWords: speech.words });
    router.replace('/results');
  };

  return (
    <Game
      cards={cards}
      otherAnswers={others}
      ignoreCase={ignoreCase}
      speech={speech}
      onGraded={onGraded}
      onOver={onOver}
    />
  );
}

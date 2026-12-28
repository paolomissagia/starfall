import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useSounds } from '../../../audio/sounds';
import type { LibraryDeck } from '../../../core/library';
import { otherAnswers, shuffle } from '../../../core/run';
import Game from '../../../game/Game';
import type { GameResult } from '../../../game/engine';
import { findDeck, finishRun, getState, useStore } from '../../../state/store';
import { goBack } from '../../../ui/kit';

/** /play/:level/:deck plays every card of the deck once, in a random order. */
export default function Play() {
  const params = useLocalSearchParams<{ level: string; deck: string }>();
  const deck = useStore((s) => findDeck(s, `${params.level}/${params.deck}`));
  if (!deck) return <Redirect href="/" />;
  return <Run key={deck.id} deck={deck} />;
}

function Run({ deck }: { deck: LibraryDeck }) {
  // Shuffled once per visit.
  const [{ cards, others }] = useState(() => {
    const shuffled = shuffle(deck.cards);
    return { cards: shuffled, others: otherAnswers(shuffled) };
  });
  // Kept for the whole run: its score belongs to the difficulty it started with.
  const [difficulty] = useState(() => getState().settings.difficulty);
  const findSound = useSounds(deck);

  const onOver = (result: GameResult) => {
    // Ended before any card was played: there is nothing to show.
    if (result.played === 0) return goBack();
    finishRun({ deckId: deck.id, difficulty, result, cardIds: cards.map((c) => c.id) });
    router.replace('/results');
  };

  return (
    <Game
      cards={cards}
      otherAnswers={others}
      difficulty={difficulty}
      soundOf={(i) => findSound(cards[i])}
      onOver={onOver}
    />
  );
}

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { describeNext } from '../../core/review';
import { deleteDeck, findDeck, updateDeck, useStore } from '../../state/store';
import type { AnswerWith, Deck } from '../../state/types';
import { confirmDeleteDeck } from '../../ui/DeckMenu';
import { BackButton, Button, Muted, Panel, Segmented, T } from '../../ui/kit';
import { Screen } from '../../ui/Screen';
import { useReviewSummary } from '../../ui/useReviewSummary';

export default function DeckSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const stored = useStore((s) => findDeck(s, id));
  // After a delete the screen keeps showing the deck while it slides away, instead of going blank
  // or redirecting home a second time.
  const [deleted, setDeleted] = useState<Deck | null>(null);
  const deck = stored ?? deleted;
  if (!deck) return <Redirect href="/" />;

  const remove = async () => {
    if (!(await confirmDeleteDeck(deck))) return;
    // Pop back to the existing home screen rather than stacking a second one on top.
    setDeleted(deck);
    router.dismissTo('/');
    deleteDeck(deck.id);
  };

  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <T weight="semibold" style={styles.title}>
          {deck.name}
        </T>
        <Muted>{deck.cards.length} cards</Muted>

        <ReviewSection deck={deck} />
        <Button label="Cards and stats" onPress={() => router.push(`/cards/${deck.id}`)} style={styles.cards} />

        <Muted style={styles.legend}>What falls, and what you type</Muted>
        <Segmented<AnswerWith>
          value={deck.settings.answerWith}
          onChange={(answerWith) => updateDeck(deck.id, { settings: { answerWith } })}
          options={[
            { value: 'back', label: 'See front, type back' },
            { value: 'front', label: 'See back, type front' },
            { value: 'mixed', label: 'Mixed' },
          ]}
        />

        <Muted style={styles.hint}>
          Type the exact answer before the rock lands and press Enter. Text in (parentheses) is optional. Stuck? Tap the
          rock to see the answer: the card then counts as forgotten and comes back tomorrow.
        </Muted>
      </Panel>
      <View style={styles.actions}>
        <Button variant="ghost" label="Rename" onPress={() => router.push(`/rename/${deck.id}`)} />
        <Button variant="ghost" label="Delete deck" onPress={() => void remove()} />
      </View>
    </Screen>
  );
}

/** Starts today's review, or says when the next one is. */
function ReviewSection({ deck }: { deck: Deck }) {
  const summary = useReviewSummary(deck);
  const { count, fresh, over, now } = summary;
  const due = count - fresh;
  const parts = [due > 0 && `${due} due`, fresh > 0 && `${fresh} new`, over > 0 && `${over} more over today’s limit`];
  const next = describeNext(summary, now);
  return (
    <View style={styles.review}>
      <Button
        variant="primary"
        big
        disabled={count === 0}
        label={count === 0 ? 'Nothing to review' : `Review ${count} card${count === 1 ? '' : 's'} ▸`}
        onPress={() => router.push(`/play/${deck.id}`)}
      />
      <Muted style={styles.hint}>
        {count === 0 ? `${next[0].toUpperCase()}${next.slice(1)}` : parts.filter(Boolean).join(' · ')}
      </Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, marginBottom: 2 },
  legend: { fontSize: 13, marginTop: 20, marginBottom: 8 },
  review: { marginTop: 18 },
  hint: { fontSize: 13, textAlign: 'center', marginTop: 12 },
  cards: { marginTop: 14 },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 16 },
});

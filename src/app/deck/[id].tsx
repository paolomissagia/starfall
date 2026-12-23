import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { describeNext } from '../../core/review';
import { isSampleId } from '../../core/sample';
import { deleteDeck, findDeck, saveSample, updateDeck, useStore } from '../../state/store';
import type { AnswerWith, Deck } from '../../state/types';
import { confirm } from '../../ui/confirm';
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

  const sample = isSampleId(deck.id);
  const save = () => {
    const saved = saveSample(deck.id);
    if (saved) router.replace(`/deck/${saved.id}`);
  };
  const remove = async () => {
    if (!(await confirm(`Delete “${deck.name}”?`, "This can't be undone.", 'Delete'))) return;
    // Pop back to the existing home screen rather than stacking a second one on top.
    setDeleted(deck);
    router.dismissTo('/');
    deleteDeck(deck.id);
  };

  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Decks" />
        <T weight="semibold" style={styles.title}>
          {deck.name}
        </T>
        <Muted>
          {sample ? 'Sample · ' : ''}
          {deck.cards.length} cards
        </Muted>

        <ReviewSection deck={deck} />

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
      {sample ? (
        <Button label="Save to my decks" onPress={save} style={styles.delete} />
      ) : (
        <Button variant="ghost" label="Delete deck" onPress={() => void remove()} style={styles.delete} />
      )}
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
  delete: { alignSelf: 'center', marginTop: 16 },
});

import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Card } from '../../../core/parser';
import type { Side } from '../../../core/schedule';
import { describeStats, scheduleStats } from '../../../core/stats';
import { deleteCard, findDeck, updateCard, useStore } from '../../../state/store';
import type { Deck } from '../../../state/types';
import { confirm } from '../../../ui/confirm';
import { BackButton, Button, Field, goBack, Muted, Panel, T } from '../../../ui/kit';
import { Screen } from '../../../ui/Screen';

/** /cards/:deck/:position edits one card. */
export default function EditCard() {
  const { id, card } = useLocalSearchParams<{ id: string; card: string }>();
  const deck = useStore((s) => findDeck(s, id));
  const index = Number(card);
  // Kept from when the screen opened: after a delete, the position belongs to the next card.
  const [original] = useState(() => deck?.cards[index]);
  if (!deck) return <Redirect href="/" />;
  if (!original) return <Redirect href={`/cards/${deck.id}`} />;
  return <Editor deck={deck} index={index} card={original} />;
}

function Editor({ deck, index, card }: { deck: Deck; index: number; card: Card }) {
  const [front, setFront] = useState(card.front);
  const [back, setBack] = useState(card.back);
  const text = { front: front.trim(), back: back.trim() };
  const valid = !!text.front && !!text.back;

  const close = () => goBack(`/cards/${deck.id}`);
  const save = () => {
    if (!valid) return;
    updateCard(deck.id, index, text);
    close();
  };
  const remove = async () => {
    if (!(await confirm('Delete this card?', `${card.front} → ${card.back}\n\nThis can't be undone.`, 'Delete'))) return;
    close();
    deleteCard(deck.id, index);
  };

  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <Field label="Front" value={front} onChangeText={setFront} multiline />
        <Field label="Back" value={back} onChangeText={setBack} multiline style={styles.next} />
        <Button variant="primary" label="Save" disabled={!valid} onPress={save} style={styles.next} />
        <View style={styles.next}>
          <SideStats card={card} side="back" label="See front, type back" />
          <SideStats card={card} side="front" label="See back, type front" />
        </View>
        <Muted style={styles.small}>Editing a card keeps its progress.</Muted>
      </Panel>
      {deck.cards.length > 1 && (
        <Button variant="ghost" label="Delete card" onPress={() => void remove()} style={styles.delete} />
      )}
    </Screen>
  );
}

function SideStats({ card, side, label }: { card: Card; side: Side; label: string }) {
  const [now] = useState(() => Date.now());
  return (
    <View style={styles.side}>
      <T weight="medium" style={styles.label}>
        {label}
      </T>
      <Muted style={styles.small}>{describeStats(scheduleStats([card.srs?.[side]], now), now)}</Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  next: { marginTop: 16 },
  side: { marginBottom: 10 },
  label: { fontSize: 14 },
  small: { fontSize: 13 },
  delete: { alignSelf: 'center', marginTop: 16 },
});

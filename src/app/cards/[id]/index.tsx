import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Card } from '../../../core/parser';
import { cardStats, deckStats, describeStats, type CardStats } from '../../../core/stats';
import { findDeck, useStore } from '../../../state/store';
import type { Deck } from '../../../state/types';
import { BackButton, H2, Muted, T } from '../../../ui/kit';
import { Starfield } from '../../../ui/Starfield';
import { colors } from '../../../ui/theme';

/** Every card in a deck, with how its reviews went. */
export default function Cards() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deck = useStore((s) => findDeck(s, id));
  if (!deck) return <Redirect href="/" />;
  return <CardList deck={deck} />;
}

function CardList({ deck }: { deck: Deck }) {
  const insets = useSafeAreaInsets();
  const { cards, settings } = deck;
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));
  const stats = useMemo(() => cards.map((c) => cardStats(c, settings.answerWith, now)), [cards, settings, now]);
  const total = useMemo(() => deckStats(stats), [stats]);

  return (
    <View style={styles.root}>
      <Starfield />
      <FlatList
        data={cards}
        keyExtractor={(_, i) => String(i)}
        initialNumToRender={15}
        renderItem={({ item, index }) => (
          <CardRow card={item} stats={stats[index]} now={now} onPress={() => router.push(`/cards/${deck.id}/${index}`)} />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <BackButton label="← Back" />
            <H2>{deck.name}</H2>
            <View style={styles.tiles}>
              <Tile label="New" value={total.new} />
              <Tile label="Due" value={total.due} />
              <Tile label="Scheduled" value={total.scheduled} />
              <Tile label="Reviews" value={total.correct + total.wrong} />
              <Tile label="Correct" value={total.correct} />
              <Tile label="Wrong" value={total.wrong} />
            </View>
            <Muted style={styles.small}>
              Only the first try each day counts as a review. Tap a card to edit or delete it.
            </Muted>
            <Pressable accessibilityRole="link" onPress={() => router.push('/help')} style={styles.help}>
              <T style={[styles.small, styles.helpText]}>How reviews work</T>
            </Pressable>
          </View>
        }
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}
      />
    </View>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.tile}>
      <T weight="bold" style={styles.value}>
        {value.toLocaleString()}
      </T>
      <Muted style={styles.small}>{label}</Muted>
    </View>
  );
}

function CardRow({ card, stats, now, onPress }: { card: Card; stats: CardStats; now: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Edits the card"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <T weight="semibold">{card.front}</T>
      <T>{card.back}</T>
      <Muted style={[styles.small, stats.status === 'due' && styles.due]}>{describeStats(stats, now)}</Muted>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, width: '100%', maxWidth: 652, alignSelf: 'center' },
  header: { marginBottom: 14 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.subtle,
  },
  value: { fontSize: 20 },
  small: { fontSize: 13 },
  help: { alignSelf: 'flex-start', paddingVertical: 8 },
  helpText: { color: colors.accent },
  row: {
    gap: 2,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.panel,
  },
  rowPressed: { borderColor: colors.accent },
  due: { color: colors.accent },
});

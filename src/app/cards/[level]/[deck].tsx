import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { speak, stopSpeaking, useVoice } from '../../../audio/speech';
import type { Card } from '../../../core/card';
import { speakable } from '../../../core/speech';
import { cardStats, deckStats, describeStats, type CardStats } from '../../../core/stats';
import { findDeck, useStore } from '../../../state/store';
import type { Deck } from '../../../state/types';
import { BackButton, H2, IconButton, Muted, T } from '../../../ui/kit';
import { Starfield } from '../../../ui/Starfield';
import { colors } from '../../../ui/theme';

/** /cards/:level/:deck lists every card in a deck, with how its reviews went and a button to hear it. */
export default function Cards() {
  const params = useLocalSearchParams<{ level: string; deck: string }>();
  const deck = useStore((s) => findDeck(s, `${params.level}/${params.deck}`));
  if (!deck) return <Redirect href="/" />;
  return <CardList deck={deck} />;
}

function CardList({ deck }: { deck: Deck }) {
  const insets = useSafeAreaInsets();
  const { cards, answerWith, speech } = deck;
  const voice = useVoice(speech.language);
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      return stopSpeaking;
    }, []),
  );
  const stats = useMemo(() => cards.map((c) => cardStats(c, answerWith, now)), [cards, answerWith, now]);
  const total = useMemo(() => deckStats(stats), [stats]);

  return (
    <View style={styles.root}>
      <Starfield />
      <FlatList
        data={cards}
        keyExtractor={(c) => c.id}
        initialNumToRender={15}
        renderItem={({ item, index }) => {
          const word = speakable(item[speech.side]);
          return (
            <CardRow
              card={item}
              stats={stats[index]}
              now={now}
              word={word}
              // Plays even when the game is muted: tapping it asks for the sound.
              onListen={voice && word ? () => speak(word, voice) : undefined}
            />
          );
        }}
        ListHeaderComponent={
          <View style={styles.header}>
            <BackButton />
            <H2>{deck.name}</H2>
            <View style={styles.tiles}>
              <Tile label="New" value={total.new} />
              <Tile label="Due" value={total.due} />
              <Tile label="Scheduled" value={total.scheduled} />
              <Tile label="Reviews" value={total.correct + total.wrong} />
              <Tile label="Correct" value={total.correct} />
              <Tile label="Wrong" value={total.wrong} />
            </View>
            <Muted style={styles.small}>Only the first try each day counts as a review.</Muted>
            <Pressable accessibilityRole="link" onPress={() => router.push('/reviews')} style={styles.help}>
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

interface CardRowProps {
  card: Card;
  stats: CardStats;
  now: number;
  /** What the button says aloud. */
  word: string;
  /** Missing when the device has no voice for the language: then there is no button. */
  onListen?: () => void;
}

function CardRow({ card, stats, now, word, onListen }: CardRowProps) {
  return (
    <View style={styles.row}>
      <View accessible style={styles.rowText}>
        <T weight="semibold">{card.front}</T>
        <T>{card.back}</T>
        <Muted style={[styles.small, stats.status === 'due' && styles.due]}>{describeStats(stats, now)}</Muted>
      </View>
      {onListen && <IconButton icon="sound" label={`Listen to ${word}`} onPress={onListen} />}
    </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.panel,
  },
  rowText: { flex: 1, gap: 2 },
  due: { color: colors.accent },
});

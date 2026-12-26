import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { speak, stopSpeaking, useVoice, type Voice } from '../../../audio/speech';
import type { DeckCard } from '../../../core/card';
import { speakable } from '../../../core/speech';
import { cardStats, deckStats, describeStats, type CardStats } from '../../../core/stats';
import { findDeck, useStore } from '../../../state/store';
import type { Deck } from '../../../state/types';
import { BackButton, fieldStyle, H2, IconButton, Muted, T } from '../../../ui/kit';
import { Starfield } from '../../../ui/Starfield';
import { colors, fonts } from '../../../ui/theme';

type StatusFilter = CardStats['status'] | null;

interface CardEntry {
  card: DeckCard;
  stats: CardStats;
  word: string;
}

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
  const [filter, setFilter] = useState<StatusFilter>(null);
  const [query, setQuery] = useState('');
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      return stopSpeaking;
    }, []),
  );
  const entries = useMemo<CardEntry[]>(
    () =>
      cards.map((card) => ({
        card,
        stats: cardStats(card, answerWith, now),
        word: speakable(card[speech.side]),
      })),
    [cards, answerWith, now, speech.side],
  );
  const total = useMemo(() => deckStats(entries.map((e) => e.stats)), [entries]);
  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      entries.filter(({ card, stats }) => {
        if (filter && stats.status !== filter) return false;
        if (!needle) return true;
        return card.front.toLowerCase().includes(needle) || card.back.toLowerCase().includes(needle);
      }),
    [entries, filter, needle],
  );
  const toggleFilter = (status: CardStats['status']) => setFilter((cur) => (cur === status ? null : status));
  const extraData = useMemo(() => ({ voice, now }), [voice, now]);
  const renderItem = useCallback(
    ({ item }: { item: CardEntry }) => <CardRow entry={item} now={now} voice={voice} />,
    [now, voice],
  );

  return (
    <View style={styles.root}>
      <Starfield />
      <FlatList
        data={visible}
        extraData={extraData}
        keyExtractor={(item) => item.card.id}
        initialNumToRender={15}
        keyboardShouldPersistTaps="handled"
        renderItem={renderItem}
        ListEmptyComponent={
          <Muted style={styles.empty}>
            {needle || filter ? 'No cards match this filter.' : 'No cards in this deck.'}
          </Muted>
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <BackButton />
            <H2>{deck.name}</H2>
            <View style={styles.tiles}>
              <Tile label="New" value={total.new} selected={filter === 'new'} onPress={() => toggleFilter('new')} />
              <Tile label="Due" value={total.due} selected={filter === 'due'} onPress={() => toggleFilter('due')} />
              <Tile
                label="Scheduled"
                value={total.scheduled}
                selected={filter === 'scheduled'}
                onPress={() => toggleFilter('scheduled')}
              />
              <Tile label="Reviews" value={total.correct + total.wrong} />
              <Tile label="Correct" value={total.correct} />
              <Tile label="Wrong" value={total.wrong} />
            </View>
            <Muted style={styles.small}>Only the first try each day counts as a review. Tap New, Due or Scheduled to filter.</Muted>
            <Pressable accessibilityRole="link" onPress={() => router.push('/reviews')} style={styles.help}>
              <T style={[styles.small, styles.helpText]}>How reviews work</T>
            </Pressable>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search cards"
              placeholderTextColor="rgba(154,160,200,0.8)"
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
              accessibilityLabel="Search cards"
              style={[fieldStyle, styles.search]}
            />
          </View>
        }
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}
      />
    </View>
  );
}

function Tile({
  label,
  value,
  selected,
  onPress,
}: {
  label: string;
  value: number;
  selected?: boolean;
  onPress?: () => void;
}) {
  const body = (
    <>
      <T weight="bold" style={[styles.value, selected && styles.tileSelectedText]}>
        {value.toLocaleString()}
      </T>
      <Muted style={styles.small}>{label}</Muted>
    </>
  );
  if (!onPress) return <View style={styles.tile}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Filter by ${label}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, styles.tileInteractive, selected && styles.tileSelected, pressed && styles.tilePressed]}
    >
      {body}
    </Pressable>
  );
}

const CardRow = memo(function CardRow({
  entry,
  now,
  voice,
}: {
  entry: CardEntry;
  now: number;
  voice: Voice | null | undefined;
}) {
  const { card, stats, word } = entry;
  return (
    <View style={styles.row}>
      <View accessible style={styles.rowText}>
        <T weight="semibold">{card.front}</T>
        <T>{card.back}</T>
        <Muted style={[styles.small, stats.status === 'due' && styles.due]}>{describeStats(stats, now)}</Muted>
      </View>
      {/* Plays even when the game is muted: tapping it asks for the sound. */}
      {voice && word && <IconButton icon="sound" label={`Listen to ${word}`} onPress={() => speak(word, voice)} />}
    </View>
  );
});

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
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.subtle,
  },
  tileInteractive: { borderColor: colors.panelBorder },
  tileSelected: { borderColor: colors.accent, backgroundColor: 'rgba(255,177,92,0.14)' },
  tileSelectedText: { color: '#ffe0bd' },
  tilePressed: { backgroundColor: 'rgba(255,255,255,0.1)' },
  value: { fontSize: 20 },
  small: { fontSize: 13 },
  help: { alignSelf: 'flex-start', paddingVertical: 8 },
  helpText: { color: colors.accent },
  search: {
    fontFamily: fonts.regular,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    marginTop: 6,
  },
  empty: { textAlign: 'center', marginTop: 24 },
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

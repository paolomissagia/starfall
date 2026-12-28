import { Redirect, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playSound, stopSound, useSounds, type Sound } from '../../../audio/sounds';
import type { DeckCard } from '../../../core/card';
import type { LibraryDeck } from '../../../core/library';
import { findDeck, useStore } from '../../../state/store';
import { count } from '../../../ui/count';
import { BackButton, fieldStyle, H2, IconButton, Muted, T } from '../../../ui/kit';
import { Starfield } from '../../../ui/Starfield';
import { colors, fonts } from '../../../ui/theme';

/** /cards/:level/:deck lists every word in a deck, with a button to hear it. */
export default function Cards() {
  const params = useLocalSearchParams<{ level: string; deck: string }>();
  const deck = useStore((s) => findDeck(s, `${params.level}/${params.deck}`));
  if (!deck) return <Redirect href="/" />;
  return <CardList deck={deck} />;
}

function CardList({ deck }: { deck: LibraryDeck }) {
  const insets = useSafeAreaInsets();
  const findSound = useSounds(deck);
  const [query, setQuery] = useState('');
  useFocusEffect(useCallback(() => stopSound, []));
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? deck.cards.filter((c) => c.front.toLowerCase().includes(needle) || c.back.toLowerCase().includes(needle))
    : deck.cards;

  return (
    <View style={styles.root}>
      <Starfield />
      <FlatList
        data={visible}
        extraData={findSound}
        keyExtractor={(card) => card.id}
        initialNumToRender={15}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <CardRow card={item} sound={findSound(item)} />}
        ListEmptyComponent={<Muted style={styles.empty}>No words match your search.</Muted>}
        ListHeaderComponent={
          <View style={styles.header}>
            <BackButton />
            <H2>{deck.name}</H2>
            <Muted style={styles.small}>{count(deck.cards.length, 'word')}</Muted>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search words"
              placeholderTextColor="rgba(154,160,200,0.8)"
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
              accessibilityLabel="Search words"
              style={[fieldStyle, styles.search]}
            />
          </View>
        }
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}
      />
    </View>
  );
}

const CardRow = memo(function CardRow({ card, sound }: { card: DeckCard; sound: Sound | undefined }) {
  return (
    <View style={styles.row}>
      <View accessible style={styles.rowText}>
        <T weight="semibold">{card.front}</T>
        <T>{card.back}</T>
      </View>
      {/* Plays even when the game is muted: tapping it asks for the sound. */}
      {sound !== undefined && (
        <IconButton icon="sound" label={`Listen to ${card.back}`} onPress={() => playSound(sound)} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, width: '100%', maxWidth: 652, alignSelf: 'center' },
  header: { marginBottom: 14 },
  small: { fontSize: 13 },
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
});

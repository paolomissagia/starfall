import { Redirect, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LEVELS } from '../../core/library';
import { findDeck, useStore } from '../../state/store';
import { DeckRow } from '../../ui/DeckRow';
import { BackButton, H2, Muted } from '../../ui/kit';
import { Screen } from '../../ui/Screen';

/** /level/:level lists the decks of a level: all of it, then topic by topic. */
export default function LevelDecks() {
  const params = useLocalSearchParams<{ level: string }>();
  const level = LEVELS.find((l) => l.id === params.level);
  const state = useStore((s) => s);
  if (!level) return <Redirect href="/" />;
  if (level.topics.length === 0) return <Redirect href={`/deck/${level.main.id}`} />;
  return (
    <Screen narrow>
      <BackButton label="← Back" />
      <H2>{level.name}</H2>
      <Muted style={styles.intro}>{level.audience}. Progress is shared between the whole level and its topics.</Muted>
      <View style={styles.list}>
        {[level.main, ...level.topics].map(({ id, whole, name }, i) => {
          const deck = findDeck(state, id)!;
          return (
            <View key={id} style={styles.list}>
              {i === 1 && (
                <Muted weight="semibold" style={styles.or}>
                  OR TOPIC BY TOPIC
                </Muted>
              )}
              <DeckRow deck={deck} title={whole ? `All of ${level.name}` : name} href={`/deck/${id}`} />
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, marginTop: -6, marginBottom: 14 },
  list: { gap: 10 },
  or: { fontSize: 12, letterSpacing: 1.4, marginTop: 8 },
});

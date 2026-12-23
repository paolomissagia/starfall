import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { LIBRARY, type Collection, type Topic } from '../core/library';
import { addTopic, useStore } from '../state/store';
import { BackButton, Button, H2, Muted, Panel, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';

/** The decks that come with the app. Each topic is added as its own deck. */
export default function Library() {
  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        {LIBRARY.map((c, i) => (
          <View key={c.id} style={i > 0 && styles.next}>
            <H2>{c.name}</H2>
            <Muted style={styles.intro}>
              {c.audience} · {c.topics.reduce((n, t) => n + t.cards.length, 0)} cards in {c.topics.length} decks
            </Muted>
            {c.topics.map((t) => (
              <TopicRow key={t.id} topic={t} learning={c.learning} />
            ))}
          </View>
        ))}
      </Panel>
    </Screen>
  );
}

function TopicRow({ topic, learning }: { topic: Topic; learning: Collection['learning'] }) {
  const deckId = useStore((s) => s.decks.find((d) => d.source === topic.id)?.id);
  const open = () => router.push(`/deck/${deckId}`);
  return (
    <View style={styles.row}>
      <Pressable style={styles.main} disabled={!deckId} onPress={open} accessible={false}>
        <T weight="semibold" style={styles.name}>
          {topic.name}
        </T>
        <Muted style={styles.small} numberOfLines={1}>
          {topic.cards.length} cards · {topic.cards.slice(0, 4).map((c) => c[learning]).join(', ')}
        </Muted>
      </Pressable>
      {deckId ? (
        <Button variant="ghost" label="Open" accessibilityLabel={`Open ${topic.name}`} onPress={open} />
      ) : (
        <Button label="Add" accessibilityLabel={`Add ${topic.name}`} onPress={() => addTopic(topic)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  next: { marginTop: 18 },
  intro: { fontSize: 14, marginTop: 4, marginBottom: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.subtle,
    paddingLeft: 16,
    paddingRight: 10,
    paddingVertical: 10,
    marginBottom: 10,
  },
  main: { flex: 1 },
  name: { fontSize: 16 },
  small: { fontSize: 13 },
});

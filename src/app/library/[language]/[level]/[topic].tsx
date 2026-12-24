import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { findTopic, type Topic } from '../../../../core/library';
import { addTopic, useStore } from '../../../../state/store';
import { BackButton, Button, H2, Muted, T } from '../../../../ui/kit';
import { Starfield } from '../../../../ui/Starfield';
import { colors } from '../../../../ui/theme';

/** Every card of a built-in deck, to look through before adding it. */
export default function TopicPreview() {
  const params = useLocalSearchParams<{ level: string; topic: string }>();
  const topic = findTopic(`${params.level}/${params.topic}`);
  if (!topic) return <Redirect href="/library" />;
  return <Preview topic={topic} />;
}

function Preview({ topic }: { topic: Topic }) {
  const insets = useSafeAreaInsets();
  const deckId = useStore((s) => s.decks.find((d) => d.source === topic.id)?.id);
  // A full level is divided by topic; a topic is a single section without a heading.
  const sections = (topic.parts ?? [topic]).map((t) => ({ title: topic.parts && t.name, data: t.cards }));
  return (
    <View style={styles.root}>
      <Starfield />
      <SectionList
        sections={sections}
        keyExtractor={(c, i) => c.id ?? String(i)}
        initialNumToRender={20}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <T weight="semibold" style={styles.section}>
              {section.title}
            </T>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <T weight="semibold" style={styles.side}>
              {item.front}
            </T>
            <T style={styles.side}>{item.back}</T>
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <BackButton label="← Back" />
            <H2>{topic.name}</H2>
            <Muted style={styles.count}>{topic.cards.length} cards</Muted>
          </View>
        }
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]}
      />
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.action}>
          {deckId ? (
            <Button big label="Added · Open deck" onPress={() => router.push(`/deck/${deckId}`)} />
          ) : (
            <Button variant="primary" big label="Add to my decks" onPress={() => addTopic(topic)} />
          )}
        </View>
      </View>
    </View>
  );
}

const width = { width: '100%', maxWidth: 652, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { ...width, paddingHorizontal: 16, paddingBottom: 20 },
  header: { marginBottom: 14 },
  section: { color: colors.accent, marginTop: 16, marginBottom: 10 },
  count: { fontSize: 14, marginTop: -6 },
  row: {
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 6,
    borderRadius: 12,
    backgroundColor: colors.panel,
  },
  side: { flex: 1, fontSize: 15 },
  footer: { borderTopWidth: 1, borderColor: colors.panelBorder, backgroundColor: colors.bg, paddingTop: 12 },
  action: { ...width, paddingHorizontal: 16 },
});

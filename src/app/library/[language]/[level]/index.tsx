import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { cardCount, findLanguage, type Collection, type Topic } from '../../../../core/library';
import { useStore } from '../../../../state/store';
import { BackButton, Button, H2, Muted, Panel, T } from '../../../../ui/kit';
import { libraryRow } from '../../../../ui/LibraryRow';
import { Screen } from '../../../../ui/Screen';

/** Third step: the decks of a level. Each can be looked through, then added as its own deck. */
export default function LevelDecks() {
  const params = useLocalSearchParams<{ language: string; level: string }>();
  const language = findLanguage(params.language);
  const level = language?.levels.find((l) => l.id === params.level);
  if (!language || !level) return <Redirect href="/library" />;
  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <H2>
          {language.name} {level.name}
        </H2>
        <Muted style={styles.intro}>
          {level.audience} · {cardCount([level])} cards
        </Muted>
        {level.topics.map((t) => (
          <TopicRow key={t.id} topic={t} languageId={language.id} learning={level.learning} />
        ))}
      </Panel>
    </Screen>
  );
}

interface TopicRowProps {
  topic: Topic;
  languageId: string;
  learning: Collection['learning'];
}

function TopicRow({ topic, languageId, learning }: TopicRowProps) {
  const deckId = useStore((s) => s.decks.find((d) => d.source === topic.id)?.id);
  const open = () => router.push(deckId ? `/deck/${deckId}` : `/library/${languageId}/${topic.id}`);
  return (
    <View style={libraryRow.row}>
      <Pressable style={libraryRow.main} onPress={open} accessible={false}>
        <T weight="semibold">{topic.name}</T>
        <Muted style={libraryRow.detail} numberOfLines={1}>
          {topic.cards.length} cards · {topic.cards.slice(0, 4).map((c) => c[learning]).join(', ')}
        </Muted>
      </Pressable>
      {deckId ? (
        <Button variant="ghost" label="Open" accessibilityLabel={`Open ${topic.name}`} onPress={open} />
      ) : (
        <Button label="View" accessibilityLabel={`View ${topic.name}`} onPress={open} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, marginTop: -6, marginBottom: 14 },
});

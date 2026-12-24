import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { cardCount, findLanguage, fullLevel, type Topic } from '../../../../core/library';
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
  const full = fullLevel(language, level);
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
        {full && (
          <>
            <TopicRow
              topic={full}
              title={`All of ${level.name}`}
              detail={`${full.cards.length} cards in one deck`}
              languageId={language.id}
            />
            <Muted weight="semibold" style={styles.or}>
              OR TOPIC BY TOPIC
            </Muted>
          </>
        )}
        {level.topics.map((t) => (
          <TopicRow
            key={t.id}
            topic={t}
            title={t.name}
            detail={`${t.cards.length} cards · ${t.cards.slice(0, 4).map((c) => c[level.learning]).join(', ')}`}
            languageId={language.id}
          />
        ))}
      </Panel>
    </Screen>
  );
}

interface TopicRowProps {
  topic: Topic;
  title: string;
  detail: string;
  languageId: string;
}

function TopicRow({ topic, title, detail, languageId }: TopicRowProps) {
  const deckId = useStore((s) => s.decks.find((d) => d.source === topic.id)?.id);
  const open = () => router.push(deckId ? `/deck/${deckId}` : `/library/${languageId}/${topic.id}`);
  return (
    <View style={libraryRow.row}>
      <Pressable style={libraryRow.main} onPress={open} accessible={false}>
        <T weight="semibold">{title}</T>
        <Muted style={libraryRow.detail} numberOfLines={1}>
          {detail}
        </Muted>
      </Pressable>
      {deckId ? (
        <Button variant="ghost" label="Open" accessibilityLabel={`Open ${title}`} onPress={open} />
      ) : (
        <Button label="View" accessibilityLabel={`View ${title}`} onPress={open} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, marginTop: -6, marginBottom: 14 },
  or: { fontSize: 12, letterSpacing: 1.4, marginTop: 8, marginBottom: 10 },
});

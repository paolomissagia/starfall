import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LEVELS } from '../../core/library';
import { useStore } from '../../state/store';
import { DeckRow } from '../../ui/DeckRow';
import { DeleteImport } from '../../ui/DeleteImport';
import { BackButton, Button, H2, Muted } from '../../ui/kit';
import { Screen } from '../../ui/Screen';

/** /level/:level lists the decks of a level: all of it, then topic by topic. */
export default function LevelDecks() {
  const params = useLocalSearchParams<{ level: string }>();
  const imported = useStore((s) => s.imports.find((l) => l.id === params.level));
  const level = imported ?? LEVELS.find((l) => l.id === params.level);
  const decks = useStore((s) => s.decks);
  if (!level) return <Redirect href="/" />;
  if (level.topics.length === 0) return <Redirect href={`/deck/${level.main.id}`} />;
  return (
    <Screen>
      <BackButton />
      <H2>{level.name}</H2>
      <Muted style={styles.intro}>{level.audience && `${level.audience}. `}Play one topic for a quick round, or all of it if you’re brave.</Muted>
      <View style={styles.list}>
        {[level.main, ...level.topics].map(({ id, whole, name }, i) => {
          const deck = decks.find((d) => d.id === id)!;
          return (
            <View key={id} style={styles.list}>
              {i === 1 && (
                <Muted weight="semibold" style={styles.or}>
                  OR TOPIC BY TOPIC
                </Muted>
              )}
              {/* The whole level is at 0, so the topics count from 1. */}
              <DeckRow
                deck={deck}
                title={whole ? `All of ${level.name}` : name}
                position={whole ? undefined : i}
                href={`/deck/${id}`}
              />
            </View>
          );
        })}
      </View>
      {level.ankiFile && <Button label="Get for Anki" onPress={() => router.push(`/anki/${level.id}`)} style={styles.anki} />}
      {imported && <DeleteImport level={imported} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, marginTop: -6, marginBottom: 14 },
  list: { gap: 10 },
  anki: { marginTop: 18 },
  or: { fontSize: 12, letterSpacing: 1.4, marginTop: 8 },
});

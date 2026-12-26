import { Redirect, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LANGUAGES } from '../../core/library';
import { useStore } from '../../state/store';
import { DeckRow } from '../../ui/DeckRow';
import { BackButton, H2, Muted } from '../../ui/kit';
import { Screen } from '../../ui/Screen';

/** /language/:language lists the levels of a language. A level leads to its decks, or to the deck when it has only one. */
export default function LanguageLevels() {
  const params = useLocalSearchParams<{ language: string }>();
  const language = LANGUAGES.find((l) => l.code === params.language);
  const decks = useStore((s) => s.decks);
  if (!language) return <Redirect href="/" />;
  return (
    <Screen>
      <BackButton />
      <H2>{language.name}</H2>
      <Muted style={styles.intro}>Choose your level.</Muted>
      <View style={styles.list}>
        {language.levels.map(({ id, shortName, audience, main, topics }) => (
          <DeckRow
            key={id}
            deck={decks.find((d) => d.id === main.id)!}
            title={shortName}
            detail={audience}
            href={topics.length > 0 ? `/level/${id}` : `/deck/${main.id}`}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, marginTop: -6, marginBottom: 14 },
  list: { gap: 10 },
});

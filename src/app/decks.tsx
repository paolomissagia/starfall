import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { LANGUAGES, type Language } from '../core/library';
import { useStore } from '../state/store';
import { DeckRow } from '../ui/DeckRow';
import { ImportButton } from '../ui/ImportButton';
import { BackButton, H2, Muted, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';

/** Where a language leads: its levels, or straight to the decks of the only one. */
function languageHref({ code, levels }: Language): Href {
  return levels.length > 1 ? `/language/${code}` : `/level/${levels[0].id}`;
}

/** /decks is the first step to a game: a language, or a deck the player imported. */
export default function Decks() {
  const imports = useStore((s) => s.imports);
  return (
    <Screen>
      <BackButton />
      <H2>What do you want to play?</H2>
      <View style={styles.list}>
        {LANGUAGES.map((language) => (
          <Pressable
            key={language.code}
            accessibilityRole="button"
            onPress={() => router.push(languageHref(language))}
            style={({ pressed }) => [styles.language, pressed && styles.pressed]}
          >
            <View style={styles.name}>
              <T weight="semibold" style={styles.title}>
                {language.name}
              </T>
              <Muted style={styles.small}>{language.levels.map((l) => l.shortName).join(' · ')}</Muted>
            </View>
            <T style={styles.arrow}>▸</T>
          </Pressable>
        ))}
        <Muted weight="semibold" style={styles.yours}>
          YOUR DECKS
        </Muted>
        {imports.map(({ id, name, main, topics }) => (
          <DeckRow key={id} deck={main} title={name} href={topics.length > 0 ? `/level/${id}` : `/deck/${main.id}`} />
        ))}
        <ImportButton />
        <Muted style={styles.small}>Anki decks (.apkg), or text files (.csv, .txt) with a word and its translation on each line.</Muted>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  language: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.panel,
  },
  pressed: { backgroundColor: 'rgba(40, 43, 80, 0.86)' },
  name: { flex: 1 },
  title: { fontSize: 19 },
  small: { fontSize: 13 },
  yours: { fontSize: 12, letterSpacing: 1.4, marginTop: 14 },
  arrow: { fontSize: 18, color: colors.accent, paddingHorizontal: 6 },
});

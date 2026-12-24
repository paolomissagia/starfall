import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { LANGUAGES } from '../core/library';
import { BackButton, H2, Muted, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';

/** /decks is the first step to a game: the language. Its levels come next, then their decks. */
export default function Languages() {
  return (
    <Screen>
      <BackButton />
      <H2>What do you want to learn?</H2>
      <View style={styles.list}>
        {LANGUAGES.map(({ code, name, levels }) => (
          <Pressable
            key={code}
            accessibilityRole="button"
            onPress={() => router.push(`/language/${code}`)}
            style={({ pressed }) => [styles.language, pressed && styles.pressed]}
          >
            <View style={styles.name}>
              <T weight="semibold" style={styles.title}>
                {name}
              </T>
              <Muted style={styles.small}>{levels.map((l) => l.shortName).join(' · ')}</Muted>
            </View>
            <T style={styles.arrow}>▸</T>
          </Pressable>
        ))}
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
  arrow: { fontSize: 18, color: colors.accent, paddingHorizontal: 6 },
});

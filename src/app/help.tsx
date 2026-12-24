import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { BackButton, H2, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';

const PAGES: { title: string; href: Href }[] = [
  { title: 'How reviews work', href: '/reviews' },
  { title: 'Privacy policy', href: '/privacy' },
];

/** The way to the pages of text about the app. */
export default function Help() {
  return (
    <Screen>
      <BackButton />
      <H2>Help</H2>
      <View style={styles.list}>
        {PAGES.map(({ title, href }) => (
          <Pressable
            key={title}
            accessibilityRole="link"
            onPress={() => router.push(href)}
            style={({ pressed }) => [styles.page, pressed && styles.pressed]}
          >
            <T weight="semibold" style={styles.title}>
              {title}
            </T>
            <T style={styles.arrow}>▸</T>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  page: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.panel,
  },
  pressed: { backgroundColor: 'rgba(40, 43, 80, 0.86)' },
  title: { flex: 1, fontSize: 17 },
  arrow: { fontSize: 18, color: colors.accent, paddingHorizontal: 6 },
});

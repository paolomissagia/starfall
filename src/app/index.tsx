import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { LANGUAGES, LEVELS } from '../core/library';
import { HeroMeteors } from '../ui/HeroMeteors';
import { Button, Muted, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { UpdateCheck } from '../ui/UpdateCheck';
import { useCompact } from '../ui/useCompact';

/** The first step with a choice to make: the languages, the levels of the only one, or the decks of the only level. */
const START: Href =
  LANGUAGES.length > 1 ? '/decks' : LEVELS.length > 1 ? `/language/${LANGUAGES[0].code}` : `/level/${LEVELS[0].id}`;

/** The homepage: what Starfall is, and the way into the decks. */
export default function Home() {
  const compact = useCompact();

  return (
    <Screen>
      {/* Three falling words in different languages, echoing what the player sees in game. */}
      <View style={styles.hero}>
        <HeroMeteors />
        <T weight="bold" style={[styles.title, compact && styles.titleCompact]}>
          Starfall
        </T>
        <Muted style={styles.tagline}>Words fall from the sky. Type the translation before they land.</Muted>
        <Button
          variant="primary"
          big
          label="Start playing ▸"
          onPress={() => router.push(START)}
          style={[styles.start, compact && styles.startCompact]}
        />
      </View>

      <View style={styles.footer}>
        <UpdateCheck />
        <View style={styles.links}>
          <Pressable accessibilityRole="link" onPress={() => router.push('/settings')} style={styles.link}>
            <Muted style={styles.small}>Settings</Muted>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push('/help')} style={styles.link}>
            <Muted style={styles.small}>Help</Muted>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Takes the height that's left, which keeps the footer at the bottom.
  hero: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 24 },
  title: { fontSize: 56, letterSpacing: -1.5, lineHeight: 64 },
  titleCompact: { fontSize: 42, lineHeight: 48 },
  tagline: { fontSize: 17, textAlign: 'center', maxWidth: 320, marginTop: 6, lineHeight: 24 },
  start: { marginTop: 36, width: '100%', maxWidth: 320 },
  startCompact: { marginTop: 20 },
  small: { fontSize: 13 },
  footer: { alignItems: 'center', gap: 4 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  link: { padding: 8 },
});

import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useStore } from '../state/store';
import { HeroMeteors } from '../ui/HeroMeteors';
import { Button, IconButton, Muted, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { toast } from '../ui/toast';
import { UpdateCheck } from '../ui/UpdateCheck';
import { useCompact } from '../ui/useCompact';

/** The homepage: what Starfall is, and the way into the decks. */
export default function Home() {
  const saveFailed = useStore((s) => s.saveFailed);
  const loadFailed = useStore((s) => s.loadFailed);
  const compact = useCompact();

  useEffect(() => {
    if (saveFailed) toast('Saving failed, so review progress may be lost when you close the app.');
  }, [saveFailed]);

  useEffect(() => {
    if (loadFailed) toast("Your progress couldn't be read, so reviews won't be saved. Restart the app to try again.");
  }, [loadFailed]);

  return (
    <Screen>
      <View style={styles.top}>
        <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
      </View>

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
          onPress={() => router.push('/decks')}
          style={[styles.start, compact && styles.startCompact]}
        />
      </View>

      <View style={styles.footer}>
        <UpdateCheck />
        <View style={styles.links}>
          <Pressable accessibilityRole="link" onPress={() => router.push('/help')} style={styles.link}>
            <Muted style={styles.small}>How reviews work</Muted>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')} style={styles.link}>
            <Muted style={styles.small}>Privacy policy</Muted>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'flex-end' },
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

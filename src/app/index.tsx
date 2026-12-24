import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LEVELS } from '../core/library';
import { findDeck, useStore } from '../state/store';
import { DeckRow } from '../ui/DeckRow';
import { IconButton, Muted, T } from '../ui/kit';
import { HeroMeteors } from '../ui/HeroMeteors';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';
import { toast } from '../ui/toast';
import { UpdateCheck } from '../ui/UpdateCheck';
import { useCompact } from '../ui/useCompact';

/** Every level in the app, ready to play. */
export default function Home() {
  const state = useStore((s) => s);
  const { decks, saveFailed, loadFailed } = state;
  const compact = useCompact();
  const started = decks.some((d) => d.cards.some((c) => c.srs));

  useEffect(() => {
    if (saveFailed) toast('Saving failed, so review progress may be lost when you close the app.');
  }, [saveFailed]);

  useEffect(() => {
    if (loadFailed) toast("Your progress couldn't be read, so reviews won't be saved. Restart the app to try again.");
  }, [loadFailed]);

  return (
    <Screen narrow>
      {started ? <BrandBar /> : <Hero compact={compact} />}

      <View style={styles.levels}>
        {LEVELS.map(({ id, name, audience, main, topics }) => (
          <DeckRow
            key={id}
            deck={findDeck(state, main.id)!}
            title={name}
            detail={audience}
            href={topics.length > 0 ? `/level/${id}` : `/deck/${main.id}`}
          />
        ))}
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

/** Title over three falling words in different languages, echoing what the player sees in game. */
function Hero({ compact }: { compact: boolean }) {
  return (
    <View style={[styles.hero, compact && styles.heroCompact]}>
      <HeroMeteors />
      <T weight="bold" style={[styles.title, compact && styles.titleCompact]}>
        Starfall
      </T>
      <Muted style={styles.tagline}>
        Words fall from the sky in the language you’re learning. Type the meaning before they land.
      </Muted>
      <View style={styles.heroSettings}>
        <SettingsButton />
      </View>
    </View>
  );
}

/** Slim header for returning players, so the decks are above the fold on small screens. */
function BrandBar() {
  return (
    <View style={styles.brandBar}>
      <View style={styles.markRock} />
      <T weight="bold" style={styles.brandTitle}>
        Starfall
      </T>
      <View style={{ flex: 1 }} />
      <SettingsButton />
    </View>
  );
}

function SettingsButton() {
  return <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} style={styles.settings} />;
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 16, marginBottom: 28 },
  heroCompact: { paddingTop: 4, marginBottom: 20 },
  heroSettings: { position: 'absolute', top: 0, right: 0 },
  title: { fontSize: 46, letterSpacing: -1.5, lineHeight: 52 },
  titleCompact: { fontSize: 38, lineHeight: 44 },
  tagline: { fontSize: 15, textAlign: 'center', maxWidth: 320, marginTop: 4, lineHeight: 21 },
  brandBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  markRock: {
    width: 22,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#4a3a33',
    borderWidth: 1.5,
    borderColor: colors.accent,
    transform: [{ rotate: '-14deg' }],
    shadowColor: colors.accentStrong,
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  // Centred above the play buttons.
  settings: { marginRight: 13 },
  brandTitle: { fontSize: 26, letterSpacing: -0.8 },
  levels: { gap: 10, marginBottom: 14 },
  small: { fontSize: 13 },
  footer: { alignItems: 'center', marginTop: 16, gap: 4 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  link: { padding: 8 },
});

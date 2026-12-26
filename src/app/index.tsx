import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { describeNext, describeToday } from '../core/review';
import { findDeck, useStore } from '../state/store';
import type { Deck } from '../state/types';
import { HeroMeteors } from '../ui/HeroMeteors';
import { Button, Muted, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { UpdateCheck } from '../ui/UpdateCheck';
import { useCompact } from '../ui/useCompact';
import { useReviewSummary } from '../ui/useReviewSummary';

/** The homepage: what Starfall is, and the way into the decks. */
export default function Home() {
  const lastDeck = useStore((s) => (s.lastDeckId ? findDeck(s, s.lastDeckId) : undefined));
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
        {lastDeck ? (
          <QuickResume deck={lastDeck} compact={compact} />
        ) : (
          <Button
            variant="primary"
            big
            label="Start playing ▸"
            onPress={() => router.push('/decks')}
            style={[styles.start, compact && styles.startCompact]}
          />
        )}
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

/** One-tap resume for the last deck played, with the full deck list right beneath it. */
function QuickResume({ deck, compact }: { deck: Deck; compact: boolean }) {
  const summary = useReviewSummary(deck);
  const { count } = summary;
  const status = count > 0 ? describeToday(summary) : describeNext(summary, summary.now);
  return (
    <View style={[styles.actions, compact && styles.startCompact]}>
      {count > 0 ? (
        <>
          <Button
            variant="primary"
            big
            label={`Continue ${deck.name} ▸`}
            onPress={() => router.push(`/play/${deck.id}`)}
          />
          <Muted style={styles.status}>{status}</Muted>
          <Button label="Choose another deck" onPress={() => router.push('/decks')} style={styles.secondary} />
        </>
      ) : (
        <>
          <Button variant="primary" big label="Choose a deck ▸" onPress={() => router.push('/decks')} />
          <Pressable accessibilityRole="button" onPress={() => router.push(`/deck/${deck.id}`)} style={styles.caughtUp}>
            <Muted style={styles.status}>
              {deck.name} · {status}
            </Muted>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Takes the height that's left, which keeps the footer at the bottom.
  hero: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 24 },
  title: { fontSize: 56, letterSpacing: -1.5, lineHeight: 64 },
  titleCompact: { fontSize: 42, lineHeight: 48 },
  tagline: { fontSize: 17, textAlign: 'center', maxWidth: 320, marginTop: 6, lineHeight: 24 },
  start: { marginTop: 36, width: '100%', maxWidth: 320 },
  actions: { marginTop: 32, width: '100%', maxWidth: 340, alignItems: 'stretch' },
  startCompact: { marginTop: 20 },
  status: { fontSize: 13, textAlign: 'center', marginTop: 8 },
  secondary: { marginTop: 14 },
  caughtUp: { paddingVertical: 4 },
  small: { fontSize: 13 },
  footer: { alignItems: 'center', gap: 4 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  link: { padding: 8 },
});

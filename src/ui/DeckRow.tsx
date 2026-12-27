import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { describeNext, describeToday } from '../core/review';
import type { Deck } from '../state/types';
import { Muted, T } from './kit';
import { colors } from './theme';
import { useReviewSummary } from './useReviewSummary';

interface DeckRowProps {
  deck: Deck;
  title: string;
  /** The deck's place in the level's suggested order, from 1. */
  position?: number;
  /** Shown before the number of cards. */
  detail?: string;
  /** Where the row leads. The round button starts playing the deck right away. */
  href: Href;
}

export function DeckRow({ deck, title, position, detail, href }: DeckRowProps) {
  const summary = useReviewSummary(deck);
  const { count } = summary;
  return (
    <View style={styles.row}>
      <Pressable
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        accessibilityRole="button"
        onPress={() => router.push(href)}
      >
        {position !== undefined && (
          <Muted weight="semibold" style={styles.position}>
            {position}
          </Muted>
        )}
        <View style={styles.text}>
          <T weight="semibold" numberOfLines={1} style={styles.title}>
            {title}
          </T>
          <Muted style={styles.small} numberOfLines={2}>
            {detail && `${detail} · `}
            {deck.cards.length} cards
            {count > 0 ? (
              <Muted style={styles.today}> · {describeToday(summary)}</Muted>
            ) : (
              ` · ${describeNext(summary, summary.now)}`
            )}
          </Muted>
        </View>
      </Pressable>
      {count > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Play ${title}`}
          onPress={() => router.push(`/play/${deck.id}`)}
          style={({ pressed }) => [styles.play, pressed && styles.playPressed]}
          hitSlop={4}
        >
          <T weight="bold" style={styles.playIcon}>
            ▶
          </T>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    paddingRight: 8,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 60,
    borderRadius: 14,
  },
  // Wide enough for two digits, so the titles line up.
  position: { minWidth: 20, fontSize: 15, textAlign: 'center' },
  text: { flex: 1 },
  title: { fontSize: 17 },
  pressed: { backgroundColor: 'rgba(255,255,255,0.04)' },
  small: { fontSize: 13 },
  today: { fontSize: 13, color: colors.accent },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPressed: { backgroundColor: '#ffbf75', transform: [{ scale: 0.95 }] },
  playIcon: { fontSize: 15, color: colors.accentText, marginLeft: 2 },
});

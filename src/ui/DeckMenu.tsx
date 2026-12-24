import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { levelLabel } from '../core/library';
import { deleteDeck } from '../state/store';
import type { Deck } from '../state/types';
import { confirm } from './confirm';
import { Dialog } from './Dialog';
import { Muted, T } from './kit';
import { colors } from './theme';

/** What long-pressing a deck on the home screen opens. */
export function DeckMenu({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const level = levelLabel(deck.source);
  const item = (label: string, action: () => void, danger = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        onClose();
        action();
      }}
      style={({ pressed }) => [styles.item, danger && styles.danger, pressed && styles.itemPressed]}
    >
      <T weight="medium" style={danger && { color: colors.danger }}>
        {label}
      </T>
    </Pressable>
  );
  const remove = async () => {
    const message = "Its cards and review progress go too. This can't be undone.";
    if (await confirm(`Delete “${deck.name}”?`, message, 'Delete')) deleteDeck(deck.id);
  };
  return (
    <Dialog position="bottom" onClose={onClose}>
      <T weight="semibold" numberOfLines={2} style={styles.title}>
        {deck.name}
      </T>
      <Muted style={styles.count}>
        {level && `${level} · `}
        {deck.cards.length} cards
      </Muted>
      <View style={styles.items}>
        {item('View cards and stats', () => router.push(`/cards/${deck.id}`))}
        {item('Rename', () => router.push(`/rename/${deck.id}`))}
        {item('Delete', () => void remove(), true)}
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, lineHeight: 26 },
  count: { fontSize: 13, marginTop: 2 },
  items: { gap: 8, marginTop: 16 },
  item: {
    minHeight: 50,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  danger: { backgroundColor: 'rgba(255,107,90,0.12)' },
  itemPressed: { opacity: 0.6 },
});

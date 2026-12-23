import { router } from 'expo-router';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteDeck } from '../state/store';
import type { Deck } from '../state/types';
import { confirm } from './confirm';
import { Muted, T } from './kit';
import { colors, radius } from './theme';

export function confirmDeleteDeck(deck: Deck): Promise<boolean> {
  return confirm(`Delete “${deck.name}”?`, "Its cards and review progress go too. This can't be undone.", 'Delete');
}

/** What long-pressing a deck on the home screen opens. */
export function DeckMenu({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const item = (label: string, action: () => void, color: string = colors.text) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        onClose();
        action();
      }}
      style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
    >
      <T weight="medium" style={{ color }}>
        {label}
      </T>
    </Pressable>
  );
  const remove = async () => {
    if (await confirmDeleteDeck(deck)) deleteDeck(deck.id);
  };
  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} accessibilityLabel="Close menu" onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <Muted weight="semibold" numberOfLines={1} style={styles.title}>
          {deck.name}
        </Muted>
        {item('View cards and stats', () => router.push(`/cards/${deck.id}`))}
        {item('Rename', () => router.push(`/rename/${deck.id}`))}
        {item('Delete', () => void remove(), colors.danger)}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    backgroundColor: '#12142c',
    borderColor: colors.panelBorder,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderTopLeftRadius: radius,
    borderTopRightRadius: radius,
    paddingTop: 14,
    paddingHorizontal: 8,
  },
  title: { fontSize: 13, paddingHorizontal: 12, marginBottom: 6 },
  item: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10 },
  itemPressed: { backgroundColor: 'rgba(255,255,255,0.06)' },
});

import { Pressable, StyleSheet, View } from 'react-native';

import { Muted, T } from './kit';
import { colors } from './theme';

/** A row that leads to the next step of the built-in decks. */
export function LibraryRow({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [libraryRow.row, pressed && libraryRow.pressed]}
    >
      <View style={libraryRow.main}>
        <T weight="semibold">{title}</T>
        <Muted style={libraryRow.detail}>{detail}</Muted>
      </View>
      <Muted style={libraryRow.chevron}>›</Muted>
    </Pressable>
  );
}

export const libraryRow = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.subtle,
    paddingLeft: 16,
    paddingRight: 10,
    paddingVertical: 10,
    marginBottom: 10,
  },
  pressed: { borderColor: colors.accent },
  main: { flex: 1 },
  detail: { fontSize: 13 },
  chevron: { fontSize: 24, paddingHorizontal: 8 },
});

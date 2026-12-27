import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Starfield } from './Starfield';
import { colors } from './theme';
import { useCompact } from './useCompact';

/** Scrollable menu screen with the starry background and safe-area padding. The header stays put above the scroll. */
export function Screen({ header, children }: { header?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  // 12 below the status bar, 4 on short screens.
  const compact = useCompact();
  const top = insets.top + (compact ? 4 : 12);
  return (
    <View style={styles.root}>
      <Starfield />
      {header && (
        <View style={[styles.header, { paddingTop: top }]}>
          <View style={styles.headerInner}>{header}</View>
        </View>
      )}
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: header ? 0 : top, paddingBottom: insets.bottom + 40 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inner}>{children}</View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingBottom: 12 },
  headerInner: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  content: { flexGrow: 1, paddingHorizontal: 16 },
  // Fills the height, so a screen can place things at its bottom.
  inner: { flexGrow: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
});

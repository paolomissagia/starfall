import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface DialogProps {
  visible?: boolean;
  /** At the bottom, within reach of the thumb, or in the middle. */
  position?: 'center' | 'bottom';
  /** Called for a tap outside, the back button and Escape. */
  onClose: () => void;
  children: ReactNode;
}

/** A card over a dimmed screen. */
export function Dialog({ visible = true, position = 'center', onClose, children }: DialogProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.root,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 },
          position === 'bottom' && styles.bottom,
        ]}
      >
        <Pressable style={styles.backdrop} accessibilityLabel="Close" onPress={onClose} />
        <View style={[styles.card, position === 'bottom' && styles.wide]}>{children}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  bottom: { justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(3,4,10,0.72)' },
  card: {
    width: '100%',
    maxWidth: 400,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(140, 150, 255, 0.28)',
    backgroundColor: '#14173a',
  },
  wide: { maxWidth: 588 },
});

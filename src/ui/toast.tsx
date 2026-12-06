import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T } from './kit';
import { colors } from './theme';

const SHOW_MS = 3200;

// Messages are shown one after another, so two at once (say, two warnings at launch) are both
// read. At most one waits behind the one on screen: a newer message replaces it, so feedback is
// never more than one message late. Messages sent before the host mounts (a screen's effect at
// launch runs before the host's own effect) wait too.
const queue: string[] = [];
let wake: (() => void) | null = null;

export function toast(message: string): void {
  if (queue.includes(message)) return;
  if (queue.length >= 2) queue.splice(1);
  queue.push(message);
  wake?.();
}

/** Mount once at the root. */
export function ToastHost() {
  const [message, setMessage] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      timer = undefined;
      const m = queue[0] ?? null;
      setMessage(m);
      if (m !== null) {
        timer = setTimeout(() => {
          queue.shift();
          next();
        }, SHOW_MS);
      }
    };
    wake = () => {
      if (timer === undefined) next();
    };
    next();
    return () => {
      wake = null;
      clearTimeout(timer);
    };
  }, []);
  if (!message) return null;
  return (
    <View style={[styles.wrap, { bottom: insets.bottom + 24 }]}>
      <View style={styles.toast} accessibilityLiveRegion="polite">
        <T>{message}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { pointerEvents: 'none', position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    maxWidth: 520,
    backgroundColor: '#1c1f44',
    borderColor: colors.panelBorder,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
});

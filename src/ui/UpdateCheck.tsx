import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Muted } from './kit';
import { colors } from './theme';
import { toast } from './toast';

type Status = 'idle' | 'checking' | 'downloading';

/** Which JavaScript the app is running: the bundle inside the APK, or an over-the-air update and its date. */
function runningLabel(): string {
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return 'built-in';
  return `updated ${Updates.createdAt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}

/** App version and a button that downloads and applies a waiting EAS Update. Hidden on web and in dev. */
export function UpdateCheck() {
  const [status, setStatus] = useState<Status>('idle');
  const version = Constants.expoConfig?.version;

  if (Platform.OS === 'web' || !Updates.isEnabled) {
    return version ? <Muted style={styles.small}>Version {version}</Muted> : null;
  }

  const check = async () => {
    setStatus('checking');
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        toast("You're on the latest version.");
        setStatus('idle');
        return;
      }
      setStatus('downloading');
      const fetched = await Updates.fetchUpdateAsync();
      // A roll back to the built-in version isn't "new" but still needs a restart to apply.
      if (!fetched.isNew && !fetched.isRollBackToEmbedded) {
        toast("You're on the latest version.");
        setStatus('idle');
        return;
      }
      // Restarts the app on the new version.
      await Updates.reloadAsync();
    } catch (e) {
      toast(`Couldn't update: ${e instanceof Error ? e.message : 'check your connection and try again.'}`);
      setStatus('idle');
    }
  };

  const busy = status !== 'idle';
  return (
    <View style={styles.root}>
      <Muted style={styles.small}>
        Version {version} · {runningLabel()}
      </Muted>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy, disabled: busy }}
        disabled={busy}
        onPress={() => void check()}
        style={({ pressed }) => [styles.button, pressed && styles.pressed, busy && { opacity: 0.6 }]}
      >
        <Muted weight="semibold" style={[styles.small, styles.label]}>
          {status === 'checking' ? 'Checking…' : status === 'downloading' ? 'Installing update…' : 'Check for updates'}
        </Muted>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 6 },
  small: { fontSize: 13 },
  button: {
    minHeight: 40,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.subtle,
  },
  pressed: { backgroundColor: 'rgba(255,255,255,0.1)' },
  label: { color: colors.accent },
});

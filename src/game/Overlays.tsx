import { StyleSheet, View } from 'react-native';

import { Button, Muted, T } from '../ui/kit';
import { colors } from '../ui/theme';

/** Shown after an impact until the player retypes the answer. Touches pass through to the game. */
export function CorrectionCard({ prompt, answer }: { prompt: string; answer: string }) {
  return (
    <View style={[styles.overlay, styles.passThrough]}>
      <View style={styles.card}>
        <T weight="semibold" style={[styles.eyebrow, { color: colors.danger }]}>
          IMPACT!
        </T>
        <T weight="semibold" style={styles.correctionPrompt}>
          {prompt}
        </T>
        <Muted style={styles.center}>The answer was</Muted>
        <T weight="bold" style={styles.correctionAnswer}>
          {answer}
        </T>
        <Muted style={[styles.center, { fontSize: 14 }]}>Type it below to continue.</Muted>
      </View>
    </View>
  );
}

export function PauseMenu({ onResume, onEnd }: { onResume: () => void; onEnd: () => void }) {
  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <T weight="semibold" style={styles.pausedTitle}>
          Paused
        </T>
        <View style={styles.pauseActions}>
          <Button variant="primary" label="Resume" onPress={onResume} />
          <Button label="End run" onPress={onEnd} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  passThrough: { pointerEvents: 'none' },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5,6,15,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    paddingBottom: 110,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.panel,
    borderColor: colors.panelBorder,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 22,
    alignItems: 'center',
  },
  eyebrow: { letterSpacing: 2, fontSize: 12 },
  center: { textAlign: 'center' },
  correctionPrompt: { fontSize: 22, textAlign: 'center', marginTop: 8, marginBottom: 12 },
  correctionAnswer: { fontSize: 26, color: colors.accent, textAlign: 'center', marginVertical: 8 },
  pausedTitle: { fontSize: 24, marginBottom: 16 },
  pauseActions: { flexDirection: 'row', gap: 10 },
});

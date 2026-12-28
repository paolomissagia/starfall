import { StyleSheet, View } from 'react-native';

import { Button, IconButton, Muted, T } from '../ui/kit';
import { colors } from '../ui/theme';

interface CorrectionCardProps {
  prompt: string;
  answer: string;
  livesLeft: number;
  onListen?: () => void;
}

/** Shown after an impact until the player retypes the answer. Touches outside the speaker button pass through. */
export function CorrectionCard({ prompt, answer, livesLeft, onListen }: CorrectionCardProps) {
  return (
    <View style={[styles.overlay, styles.passThrough]}>
      <View style={[styles.card, styles.passThrough]}>
        <T weight="semibold" style={[styles.eyebrow, { color: colors.danger }]}>
          IMPACT! {livesLeft === 1 ? 'LAST LIFE' : `${livesLeft} LIVES LEFT`}
        </T>
        <T weight="semibold" style={styles.correctionPrompt}>
          {prompt}
        </T>
        <Muted style={styles.center}>The answer was</Muted>
        <View style={styles.answerRow}>
          <T weight="bold" style={styles.correctionAnswer}>
            {answer}
          </T>
          {onListen && <IconButton icon="sound" label={`Listen to ${answer}`} onPress={onListen} />}
        </View>
        <Muted style={[styles.center, { fontSize: 14 }]}>Type it below to continue.</Muted>
      </View>
    </View>
  );
}

export function PauseMenu({ onResume, onEnd }: { onResume: () => void; onEnd: () => void }) {
  return (
    <View style={[styles.overlay, styles.opaque]}>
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
  passThrough: { pointerEvents: 'box-none' },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5,6,15,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    paddingBottom: 110,
  },
  // Hides the words, so a pause is no time to think.
  opaque: { backgroundColor: colors.bg },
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
  answerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginVertical: 8 },
  correctionAnswer: { fontSize: 26, color: colors.accent, textAlign: 'center', flexShrink: 1 },
  pausedTitle: { fontSize: 24, marginBottom: 16 },
  pauseActions: { flexDirection: 'row', gap: 10 },
});

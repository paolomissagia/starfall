import { memo } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Icon } from '../ui/icons';
import { Muted, T } from '../ui/kit';
import { colors } from '../ui/theme';
import { RULES, type HudState } from './engine';

interface Props {
  hud: HudState;
  compact: boolean;
  topInset: number;
  /** Whether words are spoken, or undefined when the deck has no recordings: then there is no button. */
  sound: boolean | undefined;
  onToggleSound: () => void;
  onPause: () => void;
  onLayout: (e: LayoutChangeEvent) => void;
}

/** Score, cards left, streak and lives across the top of the game. Re-renders only when they change. */
export const Hud = memo(function Hud({ hud, compact, topInset, sound, onToggleSound, onPause, onLayout }: Props) {
  return (
    <View
      onLayout={onLayout}
      style={[styles.hud, compact && styles.hudCompact, { paddingTop: topInset + (compact ? 6 : 10) }]}
    >
      <HudItem label="Score" value={hud.score.toLocaleString()} compact={compact} />
      <HudItem label="Left" value={String(hud.remaining)} compact={compact} />
      <HudItem label="Streak" value={hud.streak > 1 ? `×${hud.streak}` : String(hud.streak)} compact={compact} />
      <View accessible accessibilityLabel={`Lives: ${hud.lives} of ${RULES.lives}`}>
        <Muted style={styles.label}>LIVES</Muted>
        <View style={styles.lives}>
          {Array.from({ length: RULES.lives }, (_, i) => (
            <View key={i} style={[styles.life, i >= hud.lives && styles.lifeLost]} />
          ))}
        </View>
      </View>
      <View style={styles.spacer} />
      {sound !== undefined && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sound ? 'Mute' : 'Unmute'}
          onPress={onToggleSound}
          style={[styles.button, compact && styles.buttonCompact]}
          hitSlop={SOUND_HIT_SLOP}
        >
          <Icon name={sound ? 'sound' : 'muted'} color={sound ? colors.text : colors.muted} />
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pause"
        onPress={onPause}
        style={[styles.button, compact && styles.buttonCompact]}
        hitSlop={8}
      >
        <T weight="bold" style={styles.pauseIcon}>
          ❚❚
        </T>
      </Pressable>
    </View>
  );
});

function HudItem({ label, value, compact }: { label: string; value: string; compact: boolean }) {
  return (
    <View>
      <Muted style={styles.label}>{label.toUpperCase()}</Muted>
      <T weight="bold" style={[styles.value, compact && styles.valueCompact]}>
        {value}
      </T>
    </View>
  );
}

// Not towards the pause button, so their touch areas don't overlap.
const SOUND_HIT_SLOP = { top: 8, bottom: 8, left: 8 };

const styles = StyleSheet.create({
  hud: {
    pointerEvents: 'box-none',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    // Tight, so a score of six digits fits on a phone 360 px wide.
    gap: 10,
    paddingHorizontal: 12,
    paddingBottom: 10,
    // Rocks spawn below the HUD; only their exhaust trails drift up underneath it.
    backgroundColor: 'rgba(5, 6, 15, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(140, 150, 255, 0.10)',
  },
  hudCompact: { paddingBottom: 6 },
  label: { fontSize: 11, letterSpacing: 0.6 },
  value: { fontSize: 20, fontVariant: ['tabular-nums'] },
  valueCompact: { fontSize: 17 },
  lives: { flexDirection: 'row', gap: 4, paddingTop: 5 },
  // A shield.
  life: {
    width: 12,
    height: 15,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    backgroundColor: colors.teal,
  },
  lifeLost: { backgroundColor: 'rgba(255,255,255,0.15)' },
  spacer: { flex: 1 },
  button: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: { width: 36, height: 36 },
  pauseIcon: { fontSize: 13 },
});

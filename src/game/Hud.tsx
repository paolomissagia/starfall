import { memo } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Muted, T } from '../ui/kit';
import { colors } from '../ui/theme';
import type { HudState } from './engine';

interface Props {
  hud: HudState;
  compact: boolean;
  topInset: number;
  onPause: () => void;
  onLayout: (e: LayoutChangeEvent) => void;
}

/** Score, cards left and streak across the top of the game. Re-renders only when they change. */
export const Hud = memo(function Hud({ hud, compact, topInset, onPause, onLayout }: Props) {
  return (
    <View
      onLayout={onLayout}
      style={[styles.hud, compact && styles.hudCompact, { paddingTop: topInset + (compact ? 6 : 10) }]}
    >
      <HudItem label="Score" value={hud.score.toLocaleString()} compact={compact} />
      <HudItem label="Left" value={String(hud.remaining)} compact={compact} />
      <HudItem label="Streak" value={hud.streak > 1 ? `×${hud.streak}` : String(hud.streak)} compact={compact} />
      <View style={styles.spacer} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pause"
        onPress={onPause}
        style={[styles.pause, compact && styles.pauseCompact]}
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

const styles = StyleSheet.create({
  hud: {
    pointerEvents: 'box-none',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
    paddingHorizontal: 16,
    paddingBottom: 10,
    // Rocks spawn below the HUD; only their exhaust trails drift up underneath it.
    backgroundColor: 'rgba(5, 6, 15, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(140, 150, 255, 0.10)',
  },
  hudCompact: { gap: 14, paddingBottom: 6 },
  label: { fontSize: 11, letterSpacing: 1.3 },
  value: { fontSize: 20, fontVariant: ['tabular-nums'] },
  valueCompact: { fontSize: 17 },
  spacer: { flex: 1 },
  pause: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseCompact: { width: 40, height: 40 },
  pauseIcon: { fontSize: 13 },
});

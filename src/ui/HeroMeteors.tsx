import { StyleSheet, View } from 'react-native';

import { T } from './kit';
import { colors } from './theme';

/**
 * "Hello" in three languages and scripts, falling like the rocks in game. Static on purpose.
 * The middle rock is closest (bigger, lower); the side ones sit higher and dimmer.
 * Words are short so the row fits the narrowest phones.
 */
const ROCKS = [
  { text: 'привет', big: false, offset: 0 },
  { text: 'hola', big: true, offset: 18 },
  { text: '你好', big: false, offset: 6 },
] as const;

export function HeroMeteors() {
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ROCKS.map((r) => (
        <View key={r.text} style={[styles.meteor, { marginTop: r.offset }, !r.big && styles.far]}>
          <View style={[styles.trail, { width: 3, height: r.big ? 34 : 24, opacity: 0.35, left: '28%', top: r.big ? -30 : -21 }]} />
          <View style={[styles.trail, { width: 4, height: r.big ? 46 : 32, opacity: 0.6, left: '45%', top: r.big ? -40 : -28 }]} />
          <View style={[styles.trail, { width: 3, height: r.big ? 30 : 20, opacity: 0.35, left: '62%', top: r.big ? -26 : -17 }]} />
          <View style={[styles.rock, !r.big && styles.rockSmall]}>
            <T weight="semibold" style={[styles.rockText, !r.big && styles.rockTextSmall]}>
              {r.text}
            </T>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 18, paddingTop: 40, marginBottom: 14 },
  meteor: { transform: [{ rotate: '-14deg' }] },
  far: { opacity: 0.8 },
  trail: { position: 'absolute', borderRadius: 2, backgroundColor: colors.accent },
  rock: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#4a3a33',
    borderWidth: 1.5,
    borderColor: colors.accent,
    shadowColor: colors.accentStrong,
    shadowOpacity: 0.9,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  rockSmall: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, shadowRadius: 9 },
  rockText: { fontSize: 15, color: '#fff8ef' },
  rockTextSmall: { fontSize: 13 },
});

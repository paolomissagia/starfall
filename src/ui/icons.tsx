import { StyleSheet, View, type ViewStyle } from 'react-native';

/**
 * Icons drawn with plain views. An icon library would add native code, and with it a new runtime
 * fingerprint, so over-the-air updates would stop reaching installed APKs.
 */
export type IconName = 'settings' | 'reorder' | 'done' | 'sound' | 'muted';

export function Icon({ name, color }: { name: IconName; color: string }) {
  const Drawing = drawings[name];
  return (
    <View style={styles.box}>
      <Drawing color={color} />
    </View>
  );
}

const drawings: Record<IconName, (props: { color: string }) => React.ReactNode> = {
  settings: Sliders,
  reorder: Arrows,
  done: Check,
  sound: Speaker,
  muted: MutedSpeaker,
};

/** Two sliders, set to opposite sides. */
function Sliders({ color }: { color: string }) {
  const line = (flex: number): ViewStyle => ({ flex, height: STROKE, backgroundColor: color });
  return (
    <View style={styles.sliders}>
      {[
        [3, 1],
        [1, 3],
      ].map(([left, right]) => (
        <View key={left} style={styles.slider}>
          <View style={line(left)} />
          <View style={[styles.knob, { borderColor: color }]} />
          <View style={line(right)} />
        </View>
      ))}
    </View>
  );
}

/** An arrow up beside an arrow down. */
function Arrows({ color }: { color: string }) {
  const arrow = (
    <>
      <View style={[styles.shaft, { backgroundColor: color }]} />
      <View style={[styles.head, { borderColor: color }]} />
    </>
  );
  return (
    <View style={styles.arrows}>
      <View style={styles.arrow}>{arrow}</View>
      <View style={[styles.arrow, styles.down]}>{arrow}</View>
    </View>
  );
}

function Check({ color }: { color: string }) {
  return <View style={[styles.check, { borderColor: color }]} />;
}

function Speaker({ color }: { color: string }) {
  return (
    <View style={styles.speaker}>
      <View style={[styles.magnet, { backgroundColor: color }]} />
      <View style={[styles.cone, { borderRightColor: color }]} />
      <View style={[styles.wave, { borderRightColor: color }]} />
    </View>
  );
}

/** The speaker, with a cross for its sound wave. */
function MutedSpeaker({ color }: { color: string }) {
  return (
    <View style={styles.speaker}>
      <View style={[styles.magnet, { backgroundColor: color }]} />
      <View style={[styles.cone, { borderRightColor: color }]} />
      <View style={styles.cross}>
        <View style={[styles.crossBar, { backgroundColor: color, transform: [{ rotate: '45deg' }] }]} />
        <View style={[styles.crossBar, { backgroundColor: color, transform: [{ rotate: '-45deg' }] }]} />
      </View>
    </View>
  );
}

const STROKE = 2;

const styles = StyleSheet.create({
  box: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  sliders: { width: 20, gap: 3 },
  slider: { flexDirection: 'row', alignItems: 'center' },
  knob: { width: 8, height: 8, borderRadius: 4, borderWidth: STROKE },
  arrows: { flexDirection: 'row' },
  arrow: { width: 10, height: 16, alignItems: 'center' },
  down: { transform: [{ rotate: '180deg' }] },
  shaft: { width: STROKE, height: 14, marginTop: 2 },
  // A square's top-left corner, turned to point up.
  head: {
    position: 'absolute',
    top: 1.5,
    left: 2,
    width: 6,
    height: 6,
    borderTopWidth: STROKE,
    borderLeftWidth: STROKE,
    transform: [{ rotate: '45deg' }],
  },
  speaker: { width: 20, height: 16, flexDirection: 'row', alignItems: 'center' },
  magnet: { width: 4, height: 6 },
  // Sloping top and bottom borders make it widen to the right.
  cone: {
    width: 6,
    height: 16,
    borderRightWidth: 6,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  // The right quarter of a circle.
  wave: { width: 12, height: 12, marginLeft: -4, borderRadius: 6, borderWidth: STROKE, borderColor: 'transparent' },
  cross: { width: 8, height: 8, marginLeft: 2, justifyContent: 'center' },
  crossBar: { position: 'absolute', width: 9, height: STROKE },
  check: {
    width: 8,
    height: 15,
    marginTop: -4,
    borderRightWidth: STROKE,
    borderBottomWidth: STROKE,
    transform: [{ rotate: '45deg' }],
  },
});

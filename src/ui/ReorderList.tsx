import { useEffect, useState } from 'react';
import { PanResponder, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { getState, moveDeck } from '../state/store';
import type { Deck } from '../state/types';
import { T } from './kit';
import { colors } from './theme';

const ROW = 52;
const STEP = ROW + 8;

/** The decks as short rows with a handle to drag them into another order. */
export function ReorderList({ decks }: { decks: Deck[] }) {
  return (
    <View style={{ height: decks.length * STEP - (STEP - ROW) }}>
      {decks.map((d, i) => (
        <Row key={d.id} deck={d} index={i} count={decks.length} />
      ))}
    </View>
  );
}

/** Rows are placed by offset, not by layout, so a move only slides them and never jumps. */
function Row({ deck, index, count }: { deck: Deck; index: number; count: number }) {
  const { id, name } = deck;
  const [dragging, setDragging] = useState(false);
  const y = useSharedValue(index * STEP);

  useEffect(() => {
    if (!dragging) y.set(withTiming(index * STEP, { duration: 160 }));
  }, [dragging, index, y]);

  const [pan] = useState(() => {
    let start = 0;
    const end = () => setDragging(false);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // Keep the drag once it has started, instead of letting the page scroll.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        start = y.get();
        setDragging(true);
      },
      onPanResponderMove: (_, { dy }) => {
        const last = (getState().decks.length - 1) * STEP;
        const next = Math.min(last, Math.max(0, start + dy));
        y.set(next);
        moveDeck(id, Math.round(next / STEP));
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  });

  const position = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  return (
    <Animated.View style={[styles.row, dragging && styles.dragging, position]}>
      <T weight="semibold" numberOfLines={1} style={styles.name}>
        {name}
      </T>
      <View
        {...pan.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Position of ${name}`}
        accessibilityValue={{ text: `${index + 1} of ${count}` }}
        accessibilityActions={[
          { name: 'increment', label: 'Move down' },
          { name: 'decrement', label: 'Move up' },
        ]}
        onAccessibilityAction={({ nativeEvent }) => moveDeck(id, index + (nativeEvent.actionName === 'increment' ? 1 : -1))}
        style={[styles.handle, Platform.OS === 'web' && webHandle]}
      >
        <View style={styles.bar} />
        <View style={styles.bar} />
        <View style={styles.bar} />
      </View>
    </Animated.View>
  );
}

// Web only: without this a touch on the handle scrolls the page.
const webHandle = { touchAction: 'none', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: ROW,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    borderRadius: 14,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.panelBorder,
  },
  dragging: { zIndex: 1, borderColor: colors.accent, backgroundColor: '#1d2047' },
  name: { flex: 1, fontSize: 16 },
  // Centred where the play button is on a normal row.
  handle: { width: 60, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 4 },
  bar: { width: 18, height: 2, borderRadius: 1, backgroundColor: colors.muted },
});

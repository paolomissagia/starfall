import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { T } from './kit';
import { colors } from './theme';

type Word = { text: string; lang: string };

/**
 * One meaning per round, shown in three languages at once, the way a learner meets a card:
 * a foreign word falls, and the answer is the meaning typed below. Each round mixes a Latin
 * script with non-Latin ones so the hero shows off that any script works. The longest words sit
 * in the smaller side rocks so the row fits a 320pt-wide phone.
 */
const ROUNDS: { meaning: string; words: [Word, Word, Word] }[] = [
  { meaning: 'hello', words: [{ text: 'こんにちは', lang: 'JA' }, { text: 'hola', lang: 'ES' }, { text: 'привет', lang: 'RU' }] },
  { meaning: 'thank you', words: [{ text: '감사합니다', lang: 'KO' }, { text: 'merci', lang: 'FR' }, { text: 'شكرا', lang: 'AR' }] },
  { meaning: 'star', words: [{ text: 'αστέρι', lang: 'EL' }, { text: 'stella', lang: 'IT' }, { text: '星星', lang: 'ZH' }] },
  { meaning: 'friend', words: [{ text: 'दोस्त', lang: 'HI' }, { text: 'Freund', lang: 'DE' }, { text: 'amigo', lang: 'PT' }] },
  { meaning: 'water', words: [{ text: 'maji', lang: 'SW' }, { text: '水', lang: 'JA' }, { text: 'su', lang: 'TR' }] },
  { meaning: 'love', words: [{ text: '사랑', lang: 'KO' }, { text: 'amour', lang: 'FR' }, { text: 'אהבה', lang: 'HE' }] },
  { meaning: 'goodbye', words: [{ text: 'tschüss', lang: 'DE' }, { text: '再见', lang: 'ZH' }, { text: 'пока', lang: 'RU' }] },
  { meaning: 'book', words: [{ text: 'किताब', lang: 'HI' }, { text: 'libro', lang: 'ES' }, { text: 'كتاب', lang: 'AR' }] },
];

const ROUND_MS = 3400;
const FADE_OUT_MS = 180;
const FADE_IN_MS = 260;
/** Delay between rocks when a round changes, so the swap ripples left to right. */
const STAGGER_MS = 110;

/** Per-rock layout: the middle rock is closest (biggest, lowest); the side rocks sit higher and dimmer. */
const SLOTS = [
  { size: 13, offset: 0, opacity: 0.82, float: 2600 },
  { size: 16, offset: 26, opacity: 1, float: 3100 },
  { size: 13, offset: 8, opacity: 0.82, float: 2850 },
] as const;

/**
 * Three falling rocks with words in different languages, cycling while the home screen is visible.
 * `compact` drops the answer pill so short screens keep the buttons above the fold.
 */
export function HeroMeteors({ compact = false }: { compact?: boolean }) {
  const reduceMotion = useReducedMotion();
  const [round, setRound] = useState(0);

  // Only tick while the screen is focused, so the timer doesn't run under a pushed screen.
  useFocusEffect(
    useCallback(() => {
      const id = setInterval(() => setRound((r) => (r + 1) % ROUNDS.length), ROUND_MS);
      return () => clearInterval(id);
    }, []),
  );

  const { meaning, words } = ROUNDS[round];

  return (
    <View style={styles.root} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.row}>
        {words.map((word, i) => (
          <Meteor key={i} word={word} slot={i} reduceMotion={reduceMotion} />
        ))}
      </View>
      {!compact && <AnswerPill meaning={meaning} reduceMotion={reduceMotion} />}
    </View>
  );
}

/**
 * Keeps showing the previous value until it has faded out, then swaps and fades back in.
 * With reduced motion it swaps instantly.
 */
function useCrossfade<V>(value: V, delay: number, reduceMotion: boolean) {
  const [shown, setShown] = useState(value);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion || Object.is(value, shown)) return;
    opacity.value = withDelay(delay, withTiming(0, { duration: FADE_OUT_MS }));
    const t = setTimeout(() => {
      setShown(value);
      opacity.value = withTiming(1, { duration: FADE_IN_MS });
    }, delay + FADE_OUT_MS);
    return () => clearTimeout(t);
  }, [value, shown, delay, reduceMotion, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return [reduceMotion ? value : shown, style] as const;
}

function Meteor({ word, slot, reduceMotion }: { word: Word; slot: number; reduceMotion: boolean }) {
  const s = SLOTS[slot];
  const [shown, fadeStyle] = useCrossfade(word, slot * STAGGER_MS, reduceMotion);

  // A slow bob so the rocks feel like they're hanging in the sky rather than pasted on.
  const drift = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      drift.value = 0;
      return;
    }
    drift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: s.float, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: s.float, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    );
    return () => cancelAnimation(drift);
  }, [reduceMotion, s.float, drift]);
  const driftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drift.value * 5 }] }));

  const big = s.size > 13;
  return (
    <Animated.View style={[styles.slot, { marginTop: s.offset, opacity: s.opacity }, driftStyle]}>
      <View style={styles.meteor}>
        <View style={[styles.trail, { width: 2, height: big ? 30 : 22, opacity: 0.35, left: '30%', top: big ? -26 : -19 }]} />
        <View style={[styles.trail, { width: big ? 4 : 3, height: big ? 44 : 32, opacity: 0.6, left: '46%', top: big ? -38 : -28 }]} />
        <View style={[styles.trail, { width: 2, height: big ? 26 : 18, opacity: 0.35, left: '62%', top: big ? -22 : -15 }]} />
        <Animated.View style={[styles.rock, big ? styles.rockBig : styles.rockSmall, fadeStyle]}>
          <T weight="semibold" numberOfLines={1} style={[styles.rockText, { fontSize: s.size }]}>
            {shown.text}
          </T>
        </Animated.View>
      </View>
      <Animated.View style={fadeStyle}>
        <T weight="semibold" style={styles.lang}>
          {shown.lang}
        </T>
      </Animated.View>
    </Animated.View>
  );
}

/** A tiny echo of the in-game answer box, "typing" the meaning the rocks share. */
function AnswerPill({ meaning, reduceMotion }: { meaning: string; reduceMotion: boolean }) {
  const [shown, fadeStyle] = useCrossfade(meaning, SLOTS.length * STAGGER_MS, reduceMotion);

  const caret = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) {
      caret.value = 1;
      return;
    }
    caret.value = withRepeat(
      withSequence(withTiming(0, { duration: 450 }), withDelay(250, withTiming(1, { duration: 120 }))),
      -1,
    );
    return () => cancelAnimation(caret);
  }, [reduceMotion, caret]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }));

  return (
    <View style={styles.pill}>
      <Animated.View style={fadeStyle}>
        <T weight="medium" style={styles.pillText}>
          {shown}
        </T>
      </Animated.View>
      <Animated.View style={[styles.caret, caretStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', marginBottom: 18 },
  // Fixed height so the title below doesn't jump as words of different lengths rotate in.
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 14, height: 92, paddingTop: 34 },
  slot: { alignItems: 'center' },
  meteor: { transform: [{ rotate: '-14deg' }] },
  trail: { position: 'absolute', borderRadius: 2, backgroundColor: colors.accent },
  rock: {
    borderRadius: 14,
    backgroundColor: '#4a3a33',
    borderWidth: 1.5,
    borderColor: colors.accent,
    shadowColor: colors.accentStrong,
    shadowOpacity: 0.9,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  rockBig: { paddingHorizontal: 14, paddingVertical: 6, shadowRadius: 14 },
  rockSmall: { paddingHorizontal: 10, paddingVertical: 5, shadowRadius: 9 },
  rockText: { color: '#fff8ef' },
  lang: { fontSize: 10, letterSpacing: 1.2, color: colors.muted, marginTop: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.field,
    minWidth: 96,
    justifyContent: 'center',
  },
  pillText: { fontSize: 14, color: colors.teal },
  caret: { width: 2, height: 16, borderRadius: 1, backgroundColor: colors.teal },
});

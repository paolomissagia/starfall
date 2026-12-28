import { Redirect, router, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { playSound, stopSound, useSounds } from '../audio/sounds';
import { LEVELS, type LibraryDeck } from '../core/library';
import { RULES } from '../game/engine';
import { findDeck, useStore, type LastRun } from '../state/store';
import { DIFFICULTY_LABELS } from '../ui/difficulty';
import { Button, IconButton, Muted, Panel, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';

export default function Results() {
  const run = useStore((s) => s.lastRun);
  const deck = useStore((s) => findDeck(s, run?.deckId));
  if (!run || !deck) return <Redirect href="/" />;
  return <RunResults deck={deck} run={run} />;
}

function RunResults({ deck, run }: { deck: LibraryDeck; run: LastRun }) {
  const { result, difficulty, cardIds, previousBest } = run;
  const { score, cleared, livesLeft, missed } = result;
  const findSound = useSounds(deck);
  useFocusEffect(useCallback(() => stopSound, []));
  // Back to where the deck was picked, for another one.
  const imports = useStore((s) => s.imports);
  const level = [...LEVELS, ...imports].find((l) => deck.id.startsWith(`${l.id}/`));
  const decks: Href = level && level.topics.length > 0 ? `/level/${level.id}` : '/decks';
  const newBest = previousBest !== undefined && score > previousBest;

  return (
    <Screen>
      <Panel>
        <T weight="semibold" style={styles.eyebrow}>
          {cleared ? 'DECK CLEARED ★' : livesLeft === 0 ? 'OUT OF LIVES' : 'RUN ENDED'} · {DIFFICULTY_LABELS[difficulty].toUpperCase()}
        </T>
        <T weight="bold" style={styles.score} adjustsFontSizeToFit numberOfLines={1}>
          {score.toLocaleString()}
        </T>
        <Muted style={styles.center}>
          {newBest
            ? `New best! It was ${previousBest.toLocaleString()}.`
            : previousBest === undefined
              ? `Your first score in ${deck.name} on ${DIFFICULTY_LABELS[difficulty]}`
              : `Your best is ${previousBest.toLocaleString()}`}
          {cleared && `\n+${(livesLeft * RULES.lifePoints).toLocaleString()} for ${livesLeft} ${livesLeft === 1 ? 'life' : 'lives'} left`}
        </Muted>

        <View style={styles.stats}>
          {[
            ['Right', `${result.correct}/${result.total}`],
            ['Best streak', String(result.bestStreak)],
            ['Time', `${Math.floor(result.durationSec / 60)}:${String(result.durationSec % 60).padStart(2, '0')}`],
          ].map(([label, value]) => (
            <View key={label} style={styles.stat}>
              <Muted style={styles.statLabel}>{label.toUpperCase()}</Muted>
              <T weight="bold" style={styles.statValue}>
                {value}
              </T>
            </View>
          ))}
        </View>

        {missed.length > 0 && (
          <>
            <T weight="semibold" style={styles.h3}>
              Words to practise
            </T>
            <View style={styles.missed}>
              {missed.map((m, i) => {
                const card = deck.cards.find((c) => c.id === cardIds[m.cardIndex]);
                const sound = card && findSound(card);
                return (
                  <View key={m.cardIndex} style={[styles.missedRow, i === missed.length - 1 && { borderBottomWidth: 0 }]}>
                    <View style={styles.missedText}>
                      <T style={{ flexShrink: 1 }}>{m.prompt}</T>
                      <Muted>→</Muted>
                      <T weight="bold" style={{ color: colors.accent, flexShrink: 1 }}>
                        {m.answer}
                      </T>
                    </View>
                    {sound !== undefined && (
                      <IconButton icon="sound" label={`Listen to ${m.answer}`} onPress={() => playSound(sound)} />
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}

        <View style={styles.actions}>
          <Button variant="ghost" label="← Decks" onPress={() => router.dismissTo(decks)} />
          <View style={{ flex: 1 }} />
          <Button variant="primary" label="Play again ▸" onPress={() => router.replace(`/play/${deck.id}`)} />
        </View>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { color: colors.accent, textAlign: 'center', letterSpacing: 2, fontSize: 13 },
  score: { fontSize: 64, textAlign: 'center', letterSpacing: -2, lineHeight: 72 },
  center: { textAlign: 'center', marginBottom: 16 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  stat: {
    flexGrow: 1,
    flexBasis: 90,
    backgroundColor: colors.subtle,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    // Cards in a row share a height, so values line up even when one label wraps.
    justifyContent: 'space-between',
  },
  statLabel: { fontSize: 12, letterSpacing: 1.2, textAlign: 'center' },
  statValue: { fontSize: 22 },
  h3: { fontSize: 17, marginTop: 22, marginBottom: 8 },
  missed: { borderColor: colors.panelBorder, borderWidth: 1, borderRadius: 10 },
  missedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomColor: colors.panelBorder,
    borderBottomWidth: 1,
  },
  missedText: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 22 },
});

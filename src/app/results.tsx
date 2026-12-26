import { Redirect, router, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { speak, stopSpeaking, useVoice } from '../audio/speech';
import { LEVELS } from '../core/library';
import { describeNext, levelOf } from '../core/review';
import type { GameResult } from '../game/engine';
import { findDeck, useStore } from '../state/store';
import type { Deck } from '../state/types';
import { Button, IconButton, Muted, Panel, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';
import { useReviewSummary } from '../ui/useReviewSummary';

export default function Results() {
  const run = useStore((s) => s.lastRun);
  const deck = useStore((s) => findDeck(s, run?.deckId));
  if (!run || !deck) return <Redirect href="/" />;
  return <ReviewResults deck={deck} result={run.result} spokenWords={run.spokenWords} />;
}

function ReviewResults({
  deck,
  result,
  spokenWords,
}: {
  deck: Deck;
  result: GameResult;
  spokenWords?: string[];
}) {
  const summary = useReviewSummary(deck);
  const voice = useVoice(deck.speech.language);
  useFocusEffect(useCallback(() => stopSpeaking, []));
  const { count } = summary;
  const { missed } = result;
  // Back to where the deck was picked, for another one.
  const level = LEVELS.find((l) => l.id === levelOf(deck.id))!;
  const decks: Href = level.topics.length > 0 ? `/level/${level.id}` : `/language/${deck.speech.language}`;

  return (
    <Screen>
      <Panel>
        <T weight="semibold" style={styles.eyebrow}>
          {count > 0 ? 'PAUSED' : 'DONE FOR TODAY'}
        </T>
        <T weight="bold" style={styles.score}>
          {result.remembered}/{result.graded}
        </T>
        <Muted style={styles.center}>
          remembered · {count > 0 ? `${count} left today` : describeNext(summary, summary.now)}
        </Muted>

        <View style={styles.stats}>
          {[
            ['Score', result.score.toLocaleString()],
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
              Back tomorrow
            </T>
            <View style={styles.missed}>
              {missed.map((m, i) => {
                const word = spokenWords?.[m.cardIndex];
                return (
                  <View key={i} style={[styles.missedRow, i === missed.length - 1 && { borderBottomWidth: 0 }]}>
                    <View style={styles.missedText}>
                      <T style={{ flexShrink: 1 }}>{m.prompt}</T>
                      <Muted>→</Muted>
                      <T weight="bold" style={{ color: colors.accent, flexShrink: 1 }}>
                        {m.answer}
                      </T>
                    </View>
                    {voice && word && (
                      <IconButton icon="sound" label={`Listen to ${word}`} onPress={() => speak(word, voice)} />
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}

        <View style={styles.actions}>
          <Button
            variant={count > 0 ? 'ghost' : 'primary'}
            label="← Decks"
            onPress={() => router.dismissTo(decks)}
          />
          <View style={{ flex: 1 }} />
          {count > 0 && (
            <Button
              variant="primary"
              label={`Keep playing (${count})`}
              onPress={() => router.replace(`/play/${deck.id}`)}
            />
          )}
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

import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { describeNext } from '../core/review';
import { isSampleId } from '../core/sample';
import type { GameResult } from '../game/engine';
import { findDeck, saveSample, useStore } from '../state/store';
import type { Deck } from '../state/types';
import { Button, Muted, Panel, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';
import { useReviewSummary } from '../ui/useReviewSummary';

export default function Results() {
  const run = useStore((s) => s.lastRun);
  const deck = useStore((s) => findDeck(s, run?.deckId));
  if (!run || !deck) return <Redirect href="/" />;
  return <ReviewResults deck={deck} result={run.result} />;
}

function ReviewResults({ deck, result }: { deck: Deck; result: GameResult }) {
  const summary = useReviewSummary(deck);
  const { count } = summary;
  const { missed } = result;
  const sample = isSampleId(deck.id);
  const save = () => {
    const saved = saveSample(deck.id);
    if (saved) router.replace(`/deck/${saved.id}`);
  };

  return (
    <Screen narrow>
      <Panel>
        <T weight="semibold" style={styles.eyebrow}>
          {count > 0 ? 'REVIEW PAUSED' : 'REVIEW COMPLETE'}
        </T>
        <T weight="bold" style={styles.score}>
          {result.remembered}/{result.graded}
        </T>
        <Muted style={styles.center}>
          remembered · {count > 0 ? `${count} still to review today` : describeNext(summary, summary.now)}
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
              {missed.map((m, i) => (
                <View key={i} style={[styles.missedRow, i === missed.length - 1 && { borderBottomWidth: 0 }]}>
                  <T style={{ flexShrink: 1 }}>{m.prompt}</T>
                  <Muted>→</Muted>
                  <T weight="bold" style={{ color: colors.accent, flexShrink: 1 }}>
                    {m.answer}
                  </T>
                </View>
              ))}
            </View>
          </>
        )}

        {sample && (
          <Muted style={styles.sampleNote}>Save this sample to keep your progress after you close the app.</Muted>
        )}
        <View style={styles.actions}>
          <Button
            variant={count > 0 || sample ? 'ghost' : 'primary'}
            label="← Decks"
            onPress={() => router.dismissTo('/')}
          />
          <View style={{ flex: 1 }} />
          {sample && <Button variant={count > 0 ? 'secondary' : 'primary'} label="Save deck" onPress={save} />}
          {count > 0 && (
            <Button
              variant="primary"
              label={`Keep reviewing (${count})`}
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
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomColor: colors.panelBorder,
    borderBottomWidth: 1,
  },
  sampleNote: { fontSize: 14, textAlign: 'center', marginTop: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 22 },
});

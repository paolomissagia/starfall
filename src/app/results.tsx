import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { GameResult } from '../game/engine';
import { describeDay } from '../core/review';
import { isSampleId } from '../core/sample';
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
  if (run.review) return <ReviewResults deck={deck} result={run.result} />;

  const { result } = run;
  const isSample = isSampleId(deck.id);
  const accuracy = result.attempts ? `${Math.round((result.correct / result.attempts) * 100)}%` : '—';
  const time = formatTime(result.durationSec);
  const subtitle = run.practice
    ? 'Practice run'
    : !result.withLives
      ? 'Played without shields (not a best-score run)'
      : run.newBest
        ? '★ New best score!'
        : deck.best
          ? `Best: ${deck.best.toLocaleString()}`
          : '';

  return (
    <Screen narrow>
      <Panel>
        <T weight="semibold" style={styles.eyebrow}>
          RUN COMPLETE
        </T>
        <T weight="bold" style={styles.score}>
          {result.score.toLocaleString()}
        </T>
        {!!subtitle && <Muted style={styles.center}>{subtitle}</Muted>}

        <Stats
          stats={[
            ['Level', String(result.level)],
            ['Accuracy', accuracy],
            ['Best streak', String(result.bestStreak)],
            ['Time', time],
          ]}
        />
        <Missed title="To review" missed={result.missed} />

        <View style={styles.actions}>
          <Button variant="ghost" label="← Decks" onPress={() => router.dismissTo('/')} />
          <View style={{ flex: 1 }} />
          {isSample && (
            <Button
              label="Save deck"
              onPress={() => {
                const saved = saveSample(deck.id);
                if (saved) router.replace(`/deck/${saved.id}`);
              }}
            />
          )}
          {result.missed.length > 0 && (
            <Button
              label={`Practice missed (${result.missed.length})`}
              onPress={() => router.replace(`/play/${deck.id}?mode=missed`)}
            />
          )}
          <Button
            variant="primary"
            label="Play again"
            onPress={() => router.replace(`/play/${deck.id}${run.practice ? '?mode=repeat' : ''}`)}
          />
        </View>
      </Panel>
    </Screen>
  );
}

function ReviewResults({ deck, result }: { deck: Deck; result: GameResult }) {
  const { count, nextDay, now } = useReviewSummary(deck);
  const { graded, remembered } = result.review ?? { graded: 0, remembered: 0 };
  return (
    <Screen narrow>
      <Panel>
        <T weight="semibold" style={styles.eyebrow}>
          {count > 0 ? 'REVIEW PAUSED' : 'REVIEW COMPLETE'}
        </T>
        <T weight="bold" style={styles.score}>
          {remembered}/{graded}
        </T>
        <Muted style={styles.center}>
          remembered ·{' '}
          {count > 0 ? `${count} still to review today` : `next review ${describeDay(nextDay, now)}`}
        </Muted>

        <Stats
          stats={[
            ['Best streak', String(result.bestStreak)],
            ['Time', formatTime(result.durationSec)],
          ]}
        />
        <Missed title="Back tomorrow" missed={result.missed} />

        <View style={styles.actions}>
          <Button
            variant={count > 0 ? 'ghost' : 'primary'}
            label="← Decks"
            onPress={() => router.dismissTo('/')}
          />
          <View style={{ flex: 1 }} />
          {result.missed.length > 0 && (
            <Button
              label={`Practice missed (${result.missed.length})`}
              onPress={() => router.replace(`/play/${deck.id}?mode=missed`)}
            />
          )}
          {count > 0 && (
            <Button
              variant="primary"
              label={`Keep reviewing (${count})`}
              onPress={() => router.replace(`/play/${deck.id}?mode=review`)}
            />
          )}
        </View>
      </Panel>
    </Screen>
  );
}

function Stats({ stats }: { stats: [label: string, value: string][] }) {
  return (
    <View style={styles.stats}>
      {stats.map(([label, value]) => (
        <View key={label} style={styles.stat}>
          <Muted style={styles.statLabel}>{label.toUpperCase()}</Muted>
          <T weight="bold" style={styles.statValue}>
            {value}
          </T>
        </View>
      ))}
    </View>
  );
}

function Missed({ title, missed }: { title: string; missed: GameResult['missed'] }) {
  if (missed.length === 0) return null;
  return (
    <>
      <T weight="semibold" style={styles.h3}>
        {title}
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
  );
}

function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  eyebrow: { color: colors.accent, textAlign: 'center', letterSpacing: 2, fontSize: 13 },
  score: { fontSize: 64, textAlign: 'center', letterSpacing: -2, lineHeight: 72 },
  center: { textAlign: 'center', marginBottom: 16 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  stat: {
    flexGrow: 1,
    flexBasis: 110,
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
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 22 },
});

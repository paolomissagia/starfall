import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { describeDay } from '../../core/review';
import { isSampleId } from '../../core/sample';
import { deleteDeck, findDeck, saveSample, updateDeck, useStore } from '../../state/store';
import type { AnswerWith, Deck, DeckSettings } from '../../state/types';
import { confirm } from '../../ui/confirm';
import { BackButton, Button, Muted, Panel, Segmented, T } from '../../ui/kit';
import { Screen } from '../../ui/Screen';
import { colors } from '../../ui/theme';
import { useReviewSummary } from '../../ui/useReviewSummary';

export default function DeckSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const stored = useStore((s) => findDeck(s, id));
  // After a delete the screen keeps showing the deck while it slides away, instead of going blank
  // or redirecting home a second time.
  const [deleted, setDeleted] = useState<Deck | null>(null);
  const deck = stored ?? deleted;
  if (!deck) return <Redirect href="/" />;

  const sample = isSampleId(deck.id);
  const s = deck.settings;
  const change = (patch: Partial<DeckSettings>) => updateDeck(deck.id, { settings: { ...s, ...patch } });
  const save = () => {
    const saved = saveSample(deck.id);
    if (saved) router.replace(`/deck/${saved.id}`);
  };
  const remove = async () => {
    if (!(await confirm(`Delete “${deck.name}”?`, "This can't be undone.", 'Delete'))) return;
    // Pop back to the existing home screen rather than stacking a second one on top.
    setDeleted(deck);
    router.dismissTo('/');
    deleteDeck(deck.id);
  };

  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Decks" />
        <T weight="semibold" style={styles.title}>
          {deck.name}
        </T>
        <Muted>
          {sample ? 'Sample · ' : ''}
          {deck.cards.length} cards{deck.best ? ` · best score ${deck.best.toLocaleString()}` : ''}
        </Muted>

        <Muted style={styles.legend}>What falls, and what you type</Muted>
        <Segmented<AnswerWith>
          value={s.answerWith}
          onChange={(answerWith) => change({ answerWith })}
          options={[
            { value: 'back', label: 'See front, type back' },
            { value: 'front', label: 'See back, type front' },
            { value: 'mixed', label: 'Mixed' },
          ]}
        />

        <Muted style={styles.legend}>Starting speed</Muted>
        <Segmented<number>
          value={s.startLevel}
          onChange={(startLevel) => change({ startLevel })}
          options={[
            { value: 1, label: 'Gentle' },
            { value: 3, label: 'Brisk' },
            { value: 6, label: 'Frantic' },
          ]}
        />

        <View style={styles.toggles}>
          <Toggle
            label="Forgiving answers"
            hint="Ignore capitals, accents and punctuation. Words in (parentheses) are optional."
            checked={s.lenient}
            onChange={(lenient) => change({ lenient })}
          />
          <Toggle
            label="Shields"
            hint={
              s.withLives
                ? 'Lose all three and the run ends. Turn off to study for as long as you like.'
                : 'Play until you decide to stop: pause, then tap End run. Your best score won’t change.'
            }
            checked={s.withLives}
            onChange={(withLives) => change({ withLives })}
          />
        </View>

        {!sample && <ReviewSection deck={deck} />}
        <Button
          variant={sample ? 'primary' : 'secondary'}
          big
          label="Launch ▸"
          onPress={() => router.push(`/play/${deck.id}`)}
        />
        <Muted style={styles.hint}>
          Press Enter to submit an answer. Stuck? Tap a rock to peek at the answer (half points, and it goes on your
          review list).
        </Muted>
      </Panel>
      {sample ? (
        <Button label="Save to my decks" onPress={save} style={styles.delete} />
      ) : (
        <Button variant="ghost" label="Delete deck" onPress={() => void remove()} style={styles.delete} />
      )}
    </Screen>
  );
}

/** Starts today's scheduled review. Speed and shields don't apply to it. */
function ReviewSection({ deck }: { deck: Deck }) {
  const { count, fresh, nextDay, now } = useReviewSummary(deck);
  const due = count - fresh;
  const parts = [due > 0 && `${due} due`, fresh > 0 && `${fresh} new`].filter(Boolean).join(' · ');
  return (
    <View style={styles.review}>
      <Button
        variant="primary"
        big
        disabled={count === 0}
        label={count === 0 ? 'Nothing to review' : `Review ${count} card${count === 1 ? '' : 's'}`}
        onPress={() => router.push(`/play/${deck.id}?mode=review`)}
      />
      <Muted style={styles.hint}>
        {count === 0
          ? `Next review ${describeDay(nextDay, now)}. Launch to play in the meantime.`
          : `${parts}. Gentle speed, no shields: each card returns just before you’d forget it.`}
      </Muted>
    </View>
  );
}

interface ToggleProps {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function Toggle({ label, hint, checked, onChange }: ToggleProps) {
  return (
    <Pressable
      style={styles.toggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
    >
      <View style={[styles.check, checked && styles.checkOn]}>{checked && <T style={styles.tick}>✓</T>}</View>
      <View style={{ flex: 1 }}>
        <T weight="semibold">{label}</T>
        <Muted style={styles.small}>{hint}</Muted>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, marginBottom: 2 },
  legend: { fontSize: 13, marginTop: 20, marginBottom: 8 },
  toggles: { gap: 16, marginTop: 22, marginBottom: 18 },
  toggle: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  check: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.panelBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  tick: { color: colors.accentText, fontSize: 15, lineHeight: 18 },
  small: { fontSize: 14 },
  review: { marginBottom: 16 },
  hint: { fontSize: 13, textAlign: 'center', marginTop: 12 },
  delete: { alignSelf: 'center', marginTop: 16 },
});

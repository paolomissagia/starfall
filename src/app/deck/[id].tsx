import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { describeNext } from '../../core/review';
import { isSampleId } from '../../core/sample';
import { deleteDeck, findDeck, saveSample, updateDeck, useStore } from '../../state/store';
import { LIMITS, type AnswerWith, type Deck, type DeckSettings } from '../../state/types';
import { confirm } from '../../ui/confirm';
import { BackButton, Button, fieldStyle, Muted, Panel, Segmented, T } from '../../ui/kit';
import { Screen } from '../../ui/Screen';
import { colors, fonts } from '../../ui/theme';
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
          {deck.cards.length} cards
        </Muted>

        <ReviewSection deck={deck} />

        <View style={styles.limits}>
          <NumberField
            label="New cards a day"
            value={s.newPerDay}
            range={LIMITS.newPerDay}
            onChange={(newPerDay) => change({ newPerDay })}
          />
          <NumberField
            label="Total cards a day"
            value={s.reviewsPerDay}
            range={LIMITS.reviewsPerDay}
            onChange={(reviewsPerDay) => change({ reviewsPerDay })}
          />
        </View>
        <Muted style={styles.small}>
          The total covers reviews and new cards. Reviews go first, so new cards wait while you catch up.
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

        <View style={styles.toggles}>
          <Toggle
            label="Forgiving answers"
            hint="Ignore capitals, accents and punctuation. Words in (parentheses) are optional."
            checked={s.lenient}
            onChange={(lenient) => change({ lenient })}
          />
        </View>

        <Muted style={styles.hint}>
          Type the answer before the rock lands and press Enter. Stuck? Tap the rock to see the answer: the card then
          counts as forgotten and comes back tomorrow.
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

/** Starts today's review, or says when the next one is. */
function ReviewSection({ deck }: { deck: Deck }) {
  const summary = useReviewSummary(deck);
  const { count, fresh, over, now } = summary;
  const due = count - fresh;
  const parts = [due > 0 && `${due} due`, fresh > 0 && `${fresh} new`, over > 0 && `${over} more over today’s limit`];
  const next = describeNext(summary, now);
  return (
    <View style={styles.review}>
      <Button
        variant="primary"
        big
        disabled={count === 0}
        label={count === 0 ? 'Nothing to review' : `Review ${count} card${count === 1 ? '' : 's'} ▸`}
        onPress={() => router.push(`/play/${deck.id}`)}
      />
      <Muted style={styles.hint}>
        {count === 0 ? `${next[0].toUpperCase()}${next.slice(1)}` : parts.filter(Boolean).join(' · ')}
      </Muted>
    </View>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  range: { min: number; max: number };
  onChange: (value: number) => void;
}

/** A whole number. Can be emptied while typing; leaving it empty restores the last value. */
function NumberField({ label, value, range, onChange }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const edit = (text: string) => {
    const digits = text.replace(/\D/g, '');
    setDraft(digits);
    if (digits) onChange(Math.min(range.max, Math.max(range.min, Number(digits))));
  };
  return (
    <View style={styles.limit}>
      <Muted style={styles.limitLabel}>{label}</Muted>
      <TextInput
        value={draft ?? String(value)}
        onChangeText={edit}
        onBlur={() => setDraft(null)}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={String(range.max).length}
        selectTextOnFocus
        returnKeyType="done"
        accessibilityLabel={label}
        style={[fieldStyle, styles.limitInput]}
      />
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
  toggles: { gap: 16, marginTop: 22, marginBottom: 6 },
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
  review: { marginTop: 18 },
  limits: { flexDirection: 'row', gap: 10, marginTop: 20, marginBottom: 8 },
  limit: { flex: 1 },
  limitLabel: { fontSize: 13, marginBottom: 8 },
  limitInput: { fontFamily: fonts.medium, fontSize: 17, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44 },
  hint: { fontSize: 13, textAlign: 'center', marginTop: 12 },
  delete: { alignSelf: 'center', marginTop: 16 },
});

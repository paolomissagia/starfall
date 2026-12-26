import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ReminderSettings } from '../reminders/ReminderSettings';
import { updateSettings, useStore } from '../state/store';
import { LIMIT_RANGES } from '../state/types';
import { BackButton, fieldStyle, H2, Muted, Panel, Segmented } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { fonts } from '../ui/theme';

/** Settings that apply to every deck. */
export default function Settings() {
  const settings = useStore((s) => s.settings);
  return (
    <Screen>
      <Panel>
        <BackButton />
        <H2>Daily limits</H2>
        <Muted style={styles.text}>Each level has its own, shared by its topics.</Muted>
        <View style={styles.limits}>
          <NumberField
            label="New cards a day"
            value={settings.newPerDay}
            range={LIMIT_RANGES.newPerDay}
            onChange={(newPerDay) => updateSettings({ newPerDay })}
          />
          <NumberField
            label="Total cards a day"
            value={settings.reviewsPerDay}
            range={LIMIT_RANGES.reviewsPerDay}
            onChange={(reviewsPerDay) => updateSettings({ reviewsPerDay })}
          />
        </View>
        <Muted style={styles.text}>
          The total covers reviews and new cards. In each deck reviews go first, so new cards wait while you catch up.
        </Muted>
        <View style={styles.section}>
          <H2>Capital letters in answers</H2>
          <Segmented<'match' | 'ignore'>
            value={settings.ignoreCase ? 'ignore' : 'match'}
            options={[
              { value: 'match', label: 'Must match' },
              { value: 'ignore', label: 'Ignore' },
            ]}
            onChange={(v) => updateSettings({ ignoreCase: v === 'ignore' })}
          />
          <Muted style={[styles.text, styles.note]}>
            {settings.ignoreCase
              ? '“der hund” is accepted for “der Hund”. Accents and umlauts still count.'
              : '“der hund” is wrong for “der Hund”.'}
          </Muted>
        </View>
        <ReminderSettings />
      </Panel>
    </Screen>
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

const styles = StyleSheet.create({
  text: { fontSize: 14 },
  section: { marginTop: 28 },
  note: { marginTop: 12 },
  limits: { flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 12 },
  limit: { flex: 1 },
  limitLabel: { fontSize: 13, marginBottom: 8 },
  limitInput: { fontFamily: fonts.medium, fontSize: 17, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44 },
});

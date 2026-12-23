import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { updateLimits, useStore } from '../state/store';
import { LIMIT_RANGES } from '../state/types';
import { BackButton, fieldStyle, H2, Muted, Panel } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { fonts } from '../ui/theme';

/** Settings that apply to every deck. */
export default function Settings() {
  const limits = useStore((s) => s.limits);
  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <H2>Daily limits</H2>
        <Muted style={styles.text}>Shared by all your decks.</Muted>
        <View style={styles.limits}>
          <NumberField
            label="New cards a day"
            value={limits.newPerDay}
            range={LIMIT_RANGES.newPerDay}
            onChange={(newPerDay) => updateLimits({ newPerDay })}
          />
          <NumberField
            label="Total cards a day"
            value={limits.reviewsPerDay}
            range={LIMIT_RANGES.reviewsPerDay}
            onChange={(reviewsPerDay) => updateLimits({ reviewsPerDay })}
          />
        </View>
        <Muted style={styles.text}>
          The total covers reviews and new cards. In each deck reviews go first, so new cards wait while you catch up.
        </Muted>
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
  limits: { flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 12 },
  limit: { flex: 1 },
  limitLabel: { fontSize: 13, marginBottom: 8 },
  limitInput: { fontFamily: fonts.medium, fontSize: 17, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44 },
});

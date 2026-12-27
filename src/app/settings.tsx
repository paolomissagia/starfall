import { usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';

import { ReminderSettings } from '../reminders/ReminderSettings';
import { resetProgress, updateSettings, useStore } from '../state/store';
import { LIMIT_RANGES, type AppSettings } from '../state/types';
import { Button, fieldStyle, goBack, H2, Muted, Panel, Segmented, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { fonts } from '../ui/theme';
import { toast } from '../ui/toast';

/** Settings that apply to every deck. Changes count once saved. */
export default function Settings() {
  const saved = useStore((s) => s.settings);
  const [draft, setDraft] = useState<Partial<AppSettings>>({});
  /** Set when leaving was stopped by unsaved changes: carries on leaving. */
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);
  const settings = { ...saved, ...draft };
  const changed = (Object.keys(draft) as (keyof AppSettings)[]).some((key) => draft[key] !== saved[key]);

  const change = (patch: Partial<AppSettings>) => setDraft((d) => ({ ...d, ...patch }));
  const save = () => {
    Keyboard.dismiss();
    updateSettings(draft);
    setDraft({});
    setLeave(null);
    toast('Settings saved.');
  };

  usePreventRemove(changed, ({ repeat }) => {
    Keyboard.dismiss();
    setLeave({ go: repeat });
  });

  const header = (
    <>
      <View style={styles.header}>
        <Button variant="ghost" label="← Back" onPress={goBack} />
        <Button variant="primary" label="Save" disabled={!changed} onPress={save} />
      </View>
      {leave && changed && (
        <View style={styles.leave} accessibilityLiveRegion="polite">
          <Panel>
            <T>Save your changes before leaving?</T>
            <View style={styles.actions}>
              <Button
                label="Discard"
                style={styles.action}
                onPress={() => {
                  setDraft({});
                  setLeave(null);
                  leave.go();
                }}
              />
              <Button
                variant="primary"
                label="Save"
                style={styles.action}
                onPress={() => {
                  save();
                  leave.go();
                }}
              />
            </View>
          </Panel>
        </View>
      )}
    </>
  );

  return (
    <Screen header={header}>
      <Panel>
        <H2>Daily limits</H2>
        <Muted style={styles.text}>Each level has its own, shared by its topics.</Muted>
        <View style={styles.limits}>
          <NumberField
            label="New cards a day"
            value={settings.newPerDay}
            saved={saved.newPerDay}
            range={LIMIT_RANGES.newPerDay}
            onChange={(newPerDay) => change({ newPerDay })}
          />
          <NumberField
            label="Total cards a day"
            value={settings.reviewsPerDay}
            saved={saved.reviewsPerDay}
            range={LIMIT_RANGES.reviewsPerDay}
            onChange={(reviewsPerDay) => change({ reviewsPerDay })}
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
            onChange={(v) => change({ ignoreCase: v === 'ignore' })}
          />
          <Muted style={[styles.text, styles.note]}>
            {settings.ignoreCase
              ? '“der hund” is accepted for “der Hund”. Accents and umlauts still count.'
              : '“der hund” is wrong for “der Hund”.'}
          </Muted>
        </View>
        <ReminderSettings on={settings.reminder} time={settings.reminderTime} onChange={change} />
        <ResetProgress />
      </Panel>
    </Screen>
  );
}

/** Forgets every review, after asking once more. Doesn't wait for Save. */
function ResetProgress() {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const reset = async () => {
    setBusy(true);
    const done = await resetProgress();
    setBusy(false);
    setAsking(false);
    toast(done ? 'Progress reset.' : "Couldn't reset your progress. Try again.");
  };

  return (
    <View style={styles.section}>
      <H2>Reset progress</H2>
      <Muted style={styles.text}>
        {asking
          ? 'Every card in every deck becomes new again. This can’t be undone.'
          : 'Forget your review history in every deck. Your settings stay.'}
      </Muted>
      {asking ? (
        <View style={styles.actions}>
          <Button label="Cancel" disabled={busy} onPress={() => setAsking(false)} style={styles.action} />
          <Button
            variant="danger"
            label="Reset everything"
            disabled={busy}
            onPress={() => void reset()}
            style={styles.action}
          />
        </View>
      ) : (
        <Button variant="danger" label="Reset progress" onPress={() => setAsking(true)} style={styles.note} />
      )}
    </View>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  /** What emptying the field goes back to. */
  saved: number;
  range: { min: number; max: number };
  onChange: (value: number) => void;
}

/** A whole number. Can be emptied while typing; leaving it empty restores the saved value. */
function NumberField({ label, value, saved, range, onChange }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const edit = (text: string) => {
    const digits = text.replace(/\D/g, '');
    setDraft(digits);
    onChange(digits ? Math.min(range.max, Math.max(range.min, Number(digits))) : saved);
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  leave: { marginTop: 12 },
  text: { fontSize: 14 },
  section: { marginTop: 28 },
  note: { marginTop: 12 },
  limits: { flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 12 },
  limit: { flex: 1 },
  limitLabel: { fontSize: 13, marginBottom: 8 },
  limitInput: { fontFamily: fonts.medium, fontSize: 17, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  action: { flex: 1 },
});

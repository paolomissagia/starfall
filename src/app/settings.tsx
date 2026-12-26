import { useState } from 'react';
import { Platform, Share, StyleSheet, TextInput, View } from 'react-native';

import { ReminderSettings } from '../reminders/ReminderSettings';
import { exportBackup, importBackup, updateSettings, useStore } from '../state/store';
import { LIMIT_RANGES } from '../state/types';
import { BackButton, Button, fieldStyle, H2, Muted, Panel, Segmented } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { fonts } from '../ui/theme';
import { toast } from '../ui/toast';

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
        <BackupSettings />
      </Panel>
    </Screen>
  );
}

/** Exports or restores progress and settings as JSON, without any account or server. */
function BackupSettings() {
  const [importing, setImporting] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const onExport = async () => {
    const json = exportBackup();
    if (Platform.OS === 'web') {
      const date = new Date().toISOString().slice(0, 10);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `starfall-backup-${date}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Backup downloaded.');
      return;
    }
    try {
      await Share.share({ message: json, title: 'Starfall backup' });
    } catch {
      toast("Couldn't share backup.");
    }
  };

  const restore = async (raw: string) => {
    if (!raw.trim() || busy) return;
    setBusy(true);
    try {
      const result = await importBackup(raw);
      if (!result) {
        toast("That doesn't look like a Starfall backup.");
        return;
      }
      setImporting(false);
      setText('');
      toast(`Restored ${result.cards} card${result.cards === 1 ? '' : 's'}.`);
    } finally {
      setBusy(false);
    }
  };

  const pickWebFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) void file.text().then(restore);
    };
    input.click();
  };

  return (
    <View style={styles.section}>
      <H2>Progress backup</H2>
      <Muted style={styles.text}>
        Save a copy of your review history and settings, or restore one on another device.
      </Muted>
      <View style={styles.backupActions}>
        <Button label="Export" onPress={() => void onExport()} style={styles.backupButton} />
        <Button
          label={importing ? 'Cancel' : 'Import'}
          onPress={() => {
            setImporting((v) => !v);
            setText('');
          }}
          style={styles.backupButton}
        />
      </View>
      {importing && (
        <View style={styles.importBox}>
          <Muted style={styles.text}>
            Importing replaces your current progress on this device.
          </Muted>
          {Platform.OS === 'web' && (
            <Button label="Choose backup file" onPress={pickWebFile} style={styles.note} />
          )}
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Paste backup JSON here"
            placeholderTextColor="rgba(154,160,200,0.8)"
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Backup JSON"
            style={[fieldStyle, styles.backupInput]}
          />
          <Button
            variant="primary"
            label={busy ? 'Restoring…' : 'Restore backup'}
            disabled={!text.trim() || busy}
            onPress={() => void restore(text)}
            style={styles.note}
          />
        </View>
      )}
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

const styles = StyleSheet.create({
  text: { fontSize: 14 },
  section: { marginTop: 28 },
  note: { marginTop: 12 },
  limits: { flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 12 },
  limit: { flex: 1 },
  limitLabel: { fontSize: 13, marginBottom: 8 },
  limitInput: { fontFamily: fonts.medium, fontSize: 17, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44 },
  backupActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  backupButton: { flex: 1 },
  importBox: { marginTop: 14 },
  backupInput: {
    fontFamily: fonts.regular,
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 96,
    marginTop: 12,
    textAlignVertical: 'top',
  },
});

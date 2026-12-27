import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, View } from 'react-native';

import type { AppSettings } from '../state/types';
import { Button, H2, Muted, Segmented } from '../ui/kit';
import { colors } from '../ui/theme';
import { askToNotify, canNotify } from './reminders';

export interface ReminderSettingsProps {
  on: boolean;
  /** Minutes after midnight. */
  time: number;
  onChange: (patch: Partial<AppSettings>) => void;
}

/** Turns the daily reminder on or off, and sets its time. The page saves the changes. */
export function ReminderSettings({ on, time, onChange }: ReminderSettingsProps) {
  const [blocked, setBlocked] = useState(false);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!on) return;
    const check = () => void canNotify().then((allowed) => setBlocked(!allowed));
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, [on]);

  const toggle = async (value: 'on' | 'off') => {
    if (value === 'off') {
      setBlocked(false);
      onChange({ reminder: false });
      return;
    }
    const allowed = await askToNotify();
    setBlocked(!allowed);
    // Kept on when blocked, so allowing notifications in the system's settings is all that's left to do.
    onChange({ reminder: true });
  };

  const date = new Date();
  date.setHours(0, time, 0, 0);
  const label = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const hour12 = Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12;
  const is24Hour = hour12 !== undefined ? !hour12 : !/[ap]\.?m/i.test(label);
  const picker = (
    <DateTimePicker
      mode="time"
      value={date}
      is24Hour={is24Hour}
      accentColor={colors.accent}
      themeVariant="dark"
      onValueChange={(_, picked) => {
        setPicking(false);
        onChange({ reminderTime: picked.getHours() * 60 + picked.getMinutes() });
      }}
      onDismiss={() => setPicking(false)}
    />
  );

  return (
    <View style={styles.section}>
      <H2>Daily reminder</H2>
      <Segmented<'on' | 'off'>
        value={on ? 'on' : 'off'}
        options={[
          { value: 'off', label: 'Off' },
          { value: 'on', label: 'On' },
        ]}
        onChange={(v) => void toggle(v)}
      />
      {on && (
        <View style={styles.time}>
          <Muted style={styles.text}>Remind me at</Muted>
          {/* Android's picker is a dialog opened from a button; the iOS one is its own button. */}
          {Platform.OS === 'ios' ? (
            picker
          ) : (
            <>
              <Button label={label} accessibilityLabel={`Reminder time, ${label}`} onPress={() => setPicking(true)} />
              {picking && picker}
            </>
          )}
        </View>
      )}
      <Muted style={[styles.text, styles.note]}>
        {on && blocked
          ? 'Notifications are turned off for Starfall, so no reminder can arrive.'
          : 'A notification on the days you have cards due or new ones to learn.'}
      </Muted>
      {on && blocked && <Button label="Open system settings" style={styles.note} onPress={() => void Linking.openSettings()} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 28 },
  time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12 },
  text: { fontSize: 14 },
  note: { marginTop: 12 },
});

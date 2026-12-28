import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { resetBests, updateSettings, useStore } from '../state/store';
import { BackButton, Button, H2, Muted, Panel, Segmented } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { toast } from '../ui/toast';

/** Settings that apply to every deck. */
export default function Settings() {
  const sound = useStore((s) => s.settings.sound);
  return (
    <Screen>
      <Panel>
        <BackButton />
        <H2>Sound</H2>
        <Muted style={styles.text}>Say each word during a game, once it’s answered.</Muted>
        <Segmented
          value={sound ? 'on' : 'off'}
          onChange={(value) => updateSettings({ sound: value === 'on' })}
          options={[
            { value: 'on', label: 'On' },
            { value: 'off', label: 'Off' },
          ]}
        />
        <ResetBests />
      </Panel>
    </Screen>
  );
}

/** Forgets the best scores, after asking once more. */
function ResetBests() {
  const [asking, setAsking] = useState(false);
  return (
    <View style={styles.section}>
      <H2>Best scores</H2>
      <Muted style={styles.text}>
        {asking ? 'Your best score in every deck will be gone. This can’t be undone.' : 'Start again from zero in every deck.'}
      </Muted>
      {asking ? (
        <View style={styles.actions}>
          <Button label="Cancel" onPress={() => setAsking(false)} style={styles.action} />
          <Button
            variant="danger"
            label="Reset"
            onPress={() => {
              resetBests();
              setAsking(false);
              toast('Best scores reset.');
            }}
            style={styles.action}
          />
        </View>
      ) : (
        <Button variant="danger" label="Reset best scores" onPress={() => setAsking(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 14, marginTop: -4, marginBottom: 12 },
  section: { marginTop: 28 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
});

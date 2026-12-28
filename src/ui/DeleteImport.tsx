import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Level } from '../core/library';
import { removeImport } from '../state/store';
import { Button, Muted } from './kit';
import { toast } from './toast';

/** Deletes an imported deck, after asking once more. */
export function DeleteImport({ level }: { level: Level }) {
  const [asking, setAsking] = useState(false);

  const remove = async () => {
    // Leaves first: without its deck this screen would send the player home.
    router.dismissTo('/decks');
    try {
      await removeImport(level);
      toast(`${level.name} deleted.`);
    } catch {
      toast('Couldn’t delete this deck. Try again.');
    }
  };

  if (!asking) {
    return <Button variant="danger" label="Delete this deck" onPress={() => setAsking(true)} style={styles.section} />;
  }
  return (
    <View style={styles.section}>
      <Muted style={styles.text}>Delete {level.name} and its best scores? You can import it again.</Muted>
      <View style={styles.actions}>
        <Button label="Cancel" onPress={() => setAsking(false)} style={styles.action} />
        <Button variant="danger" label="Delete" onPress={() => void remove()} style={styles.action} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 28 },
  text: { fontSize: 14, textAlign: 'center', marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
});

import { StyleSheet } from 'react-native';

import { useVoice } from '../audio/speech';
import type { Deck } from '../state/types';
import { Muted } from './kit';

/** Says why a deck is silent when the device has no voice for its language. */
export function VoiceNote({ deck }: { deck: Deck }) {
  const voice = useVoice(deck.speech.language);
  if (voice !== null) return null;
  return (
    <Muted style={styles.note}>
      This device has no {deck.language} voice, so words won’t be spoken. You can add one in its text-to-speech settings.
    </Muted>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, marginTop: 20 },
});

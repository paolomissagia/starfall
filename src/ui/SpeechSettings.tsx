import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useVoice } from '../audio/speech';
import { deckSpeech, SPEECH_LANGUAGES } from '../core/speech';
import type { Side } from '../core/schedule';
import { updateDeck } from '../state/store';
import type { Deck } from '../state/types';
import { Button, Muted, Segmented } from './kit';

const OFF = 'off';
const OPTIONS = [
  { value: OFF, label: 'Off' },
  ...Object.entries(SPEECH_LANGUAGES).map(([value, label]) => ({ value, label })),
];

/** Pronunciation on the deck screen: a choice for imported decks, and a note when the device has no voice. */
export function SpeechSettings({ deck }: { deck: Deck }) {
  const [choosing, setChoosing] = useState(false);
  const speech = deckSpeech(deck);
  const voice = useVoice(speech?.language);
  const name = speech && SPEECH_LANGUAGES[speech.language];
  const builtIn = !!deck.source;
  const missing = speech && voice === null;
  if (builtIn && !missing) return null;

  const change = (language: string, side: Side) => {
    const next = language === OFF ? undefined : { language, side };
    updateDeck(deck.id, { settings: { ...deck.settings, speech: next } });
  };
  return (
    <View>
      <Muted style={styles.legend}>Pronunciation</Muted>
      {!builtIn && !choosing && <Button label={name ?? 'Off'} onPress={() => setChoosing(true)} />}
      {!builtIn && choosing && (
        <Segmented
          value={speech?.language ?? OFF}
          options={OPTIONS}
          onChange={(language) => {
            change(language, speech?.side ?? 'front');
            setChoosing(false);
          }}
        />
      )}
      {!builtIn && speech && (
        <View style={styles.side}>
          <Segmented<Side>
            value={speech.side}
            options={[
              { value: 'front', label: `Front is ${name}` },
              { value: 'back', label: `Back is ${name}` },
            ]}
            onChange={(side) => change(speech.language, side)}
          />
        </View>
      )}
      {missing && (
        <Muted style={styles.note}>
          This device has no {name} voice, so words won’t be spoken. You can add one in its text-to-speech settings.
        </Muted>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { fontSize: 13, marginTop: 20, marginBottom: 8 },
  side: { marginTop: 6 },
  note: { fontSize: 13, marginTop: 8 },
});

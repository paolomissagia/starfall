import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { findDeck, updateDeck, useStore } from '../../state/store';
import { BackButton, Button, Field, goBack, Panel } from '../../ui/kit';
import { Screen } from '../../ui/Screen';

export default function RenameDeck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deck = useStore((s) => findDeck(s, id));
  const [name, setName] = useState(deck?.name ?? '');
  if (!deck) return <Redirect href="/" />;

  const text = name.trim();
  const save = () => {
    if (!text) return;
    if (text !== deck.name) updateDeck(deck.id, { name: text });
    goBack('/');
  };
  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <Field label="Deck name" value={name} onChangeText={setName} maxLength={80} autoFocus onSubmitEditing={save} />
        <Button variant="primary" label="Save" disabled={!text} onPress={save} style={{ marginTop: 20 }} />
      </Panel>
    </Screen>
  );
}

import { router } from 'expo-router';

import { cardCount, LIBRARY } from '../../core/library';
import { BackButton, H2, Panel } from '../../ui/kit';
import { LibraryRow } from '../../ui/LibraryRow';
import { Screen } from '../../ui/Screen';

/** The decks that come with the app, by language and then level. First step: the language. */
export default function Languages() {
  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <H2>Choose a language</H2>
        {LIBRARY.map((language) => (
          <LibraryRow
            key={language.id}
            title={language.name}
            detail={`${language.levels.map((l) => l.name).join(', ')} · ${cardCount(language.levels)} cards`}
            onPress={() => router.push(`/library/${language.id}`)}
          />
        ))}
      </Panel>
    </Screen>
  );
}

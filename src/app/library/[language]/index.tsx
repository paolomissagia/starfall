import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { cardCount, findLanguage, type Collection } from '../../../core/library';
import { BackButton, H2, Panel } from '../../../ui/kit';
import { LibraryRow } from '../../../ui/LibraryRow';
import { Screen } from '../../../ui/Screen';

/** Second step: the level. A level with a single deck goes straight to its words. */
export default function Levels() {
  const params = useLocalSearchParams<{ language: string }>();
  const language = findLanguage(params.language);
  if (!language) return <Redirect href="/library" />;

  const open = ({ id, topics }: Collection) =>
    router.push(topics.length === 1 ? `/library/${language.id}/${topics[0].id}` : `/library/${language.id}/${id}`);
  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <H2>{language.name}</H2>
        {language.levels.map((level) => (
          <LibraryRow
            key={level.id}
            title={level.name}
            detail={[
              level.audience,
              level.topics.length > 1 && `${level.topics.length} decks`,
              `${cardCount([level])} cards`,
            ]
              .filter(Boolean)
              .join(' · ')}
            onPress={() => open(level)}
          />
        ))}
      </Panel>
    </Screen>
  );
}

import * as Linking from 'expo-linking';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { CHANGES, LEVELS } from '../../core/library';
import { BackButton, Button, H2, Muted, Panel, T } from '../../ui/kit';
import { Screen } from '../../ui/Screen';
import { toast } from '../../ui/toast';

/** Where the packages are. The website has them itself, so a preview of it offers its own. */
const SITE = Platform.OS === 'web' ? '' : 'https://starfall-indol.vercel.app';

/** /anki/:level offers a level as an Anki package, and says what changed in each version. */
export default function Anki() {
  const params = useLocalSearchParams<{ level: string }>();
  const level = LEVELS.find((l) => l.id === params.level);
  if (!level?.ankiFile) return <Redirect href="/" />;
  const versions = CHANGES.flatMap(({ version, levels }) => {
    const change = levels.find((l) => l.level === level.id);
    return change ? [{ version, ...change }] : [];
  });

  const download = () => {
    Linking.openURL(`${SITE}/${level.ankiFile}`).catch(() => toast('Couldn’t open the download. Try again.'));
  };

  return (
    <Screen>
      <Panel>
        <BackButton />
        <H2>{level.name} for Anki</H2>
        <Muted style={styles.text}>
          Learn the same words in Anki, with their recordings. It’s one file with a subdeck for each topic.
        </Muted>
        <Button variant="primary" big label="Download for Anki" onPress={download} style={styles.download} />
        <Muted style={styles.text}>Open the file with Anki or AnkiDroid to import it.</Muted>

        <T weight="semibold" style={styles.heading}>
          Already have it?
        </T>
        <Muted style={styles.text}>
          Download it again after a change and import it. Words are added and corrected, and you keep your progress. Anki doesn’t
          delete removed words or move cards to another subdeck, so that’s up to you. To move them, search for the tag shown below in
          its card browser, select all the cards and use Change Deck.
        </Muted>

        {versions.length > 0 && (
          <T weight="semibold" style={styles.heading}>
            What changed
          </T>
        )}
        {versions.map(({ version, added, moved, changed, removed }) => (
          <View key={version} style={styles.version}>
            <Muted weight="semibold" style={styles.number}>
              VERSION {version}
            </Muted>
            <Words title="Added" words={added} />
            {moved.map(({ deck, tag, words }) => (
              <View key={tag} style={styles.moved}>
                <Words title={`Moved to ${deck}`} words={words} />
                <Muted style={styles.small}>
                  In Anki: <T style={styles.small}>tag:{tag}</T>
                </Muted>
              </View>
            ))}
            <Words title="Changed" words={changed} />
            <Words title="Removed" words={removed} />
          </View>
        ))}
      </Panel>
    </Screen>
  );
}

function Words({ title, words }: { title: string; words: string[] }) {
  if (words.length === 0) return null;
  return (
    <T style={styles.words}>
      <T weight="semibold" style={styles.words}>
        {title} ({words.length}):{' '}
      </T>
      <Muted style={styles.words}>{words.join(', ')}</Muted>
    </T>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 14, lineHeight: 21 },
  download: { marginTop: 18, marginBottom: 12 },
  heading: { fontSize: 17, marginTop: 24, marginBottom: 6 },
  version: { gap: 10, marginTop: 6, marginBottom: 12 },
  number: { fontSize: 12, letterSpacing: 1.4 },
  moved: { gap: 4 },
  words: { fontSize: 14, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 19 },
});

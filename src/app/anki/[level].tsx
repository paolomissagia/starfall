import * as Linking from 'expo-linking';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';

import { LEVELS } from '../../core/library';
import { BackButton, Button, H2, Muted, Panel, T } from '../../ui/kit';
import { Screen } from '../../ui/Screen';
import { toast } from '../../ui/toast';

/** Where the packages are. The website has them itself, so a preview of it offers its own. */
const SITE = Platform.OS === 'web' ? '' : 'https://starfall-indol.vercel.app';

/** Where the release notes are, with what changed in the decks in each version. */
const RELEASES = 'https://github.com/paolomissagia/starfall/releases';

/** /anki/:level offers a level as an Anki package, and links to what changed. */
export default function Anki() {
  const params = useLocalSearchParams<{ level: string }>();
  const level = LEVELS.find((l) => l.id === params.level);
  if (!level?.ankiFile) return <Redirect href="/" />;
  const open = (url: string) => {
    Linking.openURL(url).catch(() => toast('Couldn’t open the link. Try again.'));
  };

  return (
    <Screen>
      <Panel>
        <BackButton />
        <H2>{level.name} for Anki</H2>
        <Muted style={styles.text}>
          Learn the same words in Anki, with their recordings. It’s one file with a subdeck for each topic.
        </Muted>
        <Button variant="primary" big label="Download for Anki" onPress={() => open(`${SITE}/${level.ankiFile}`)} style={styles.download} />
        <Muted style={styles.text}>Open the file with Anki or AnkiDroid to import it.</Muted>

        <T weight="semibold" style={styles.heading}>
          Already have it?
        </T>
        <Muted style={styles.text}>
          Download it again after a change and import it. Words are added and corrected, and you keep your progress. Anki doesn’t
          delete removed words or move cards to another subdeck, so that’s up to you. The release notes list every change.
        </Muted>

        <Button label="See what changed" onPress={() => open(RELEASES)} style={styles.changes} />
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 14, lineHeight: 21 },
  download: { marginTop: 18, marginBottom: 12 },
  heading: { fontSize: 17, marginTop: 24, marginBottom: 6 },
  changes: { marginTop: 14 },
});

import { StyleSheet } from 'react-native';

import { BackButton, Muted, Panel, T } from './kit';
import { Screen } from './Screen';

/** A page of text: a title, then sections of a heading and a paragraph. */
export function Article({ title, note, sections }: { title: string; note?: string; sections: [string, string][] }) {
  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <T weight="bold" style={styles.title}>
          {title}
        </T>
        {note && <Muted style={styles.note}>{note}</Muted>}
        {sections.map(([heading, body]) => (
          <T key={heading} style={styles.section}>
            <T weight="semibold">{heading}</T>
            {'\n'}
            <Muted>{body}</Muted>
          </T>
        ))}
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26 },
  note: { fontSize: 13, marginBottom: 8 },
  section: { marginTop: 14, lineHeight: 23 },
});

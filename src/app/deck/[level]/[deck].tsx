import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';

import { RULES } from '../../../game/engine';
import { findDeck, useStore } from '../../../state/store';
import { count } from '../../../ui/count';
import { BackButton, Button, Muted, Panel, T } from '../../../ui/kit';
import { DeleteImport } from '../../../ui/DeleteImport';
import { Screen } from '../../../ui/Screen';
import { colors } from '../../../ui/theme';

/** /deck/:level/:deck starts a deck. */
export default function DeckSetup() {
  const params = useLocalSearchParams<{ level: string; deck: string }>();
  const deck = useStore((s) => findDeck(s, `${params.level}/${params.deck}`));
  const best = useStore((s) => deck && s.bests[deck.id]);
  const imported = useStore((s) => s.imports.find((l) => l.id === params.level));
  if (!deck) return <Redirect href="/" />;

  return (
    <Screen>
      <Panel>
        <BackButton />
        <T weight="semibold" style={styles.title}>
          {deck.name}
        </T>
        <Muted>
          {deck.levelName && `${deck.levelName} · `}
          {count(deck.cards.length, 'word')}
        </Muted>
        {best && (
          <T weight="semibold" style={styles.best}>
            Best score: {best.score.toLocaleString()}
            {best.cleared && ' · Cleared ★'}
          </T>
        )}

        <Button
          variant="primary"
          big
          label="Play ▸"
          onPress={() => router.push(`/play/${deck.id}`)}
          style={styles.play}
        />
        <Muted style={styles.hint}>
          Type each word{deck.languages && ` in ${deck.languages.learned}`} before it lands. The faster you are, the more points you get. You
          have {RULES.lives} lives. Capitals and punctuation count.
        </Muted>
        <Button label="View words" onPress={() => router.push(`/cards/${deck.id}`)} style={styles.cards} />
        {imported && imported.topics.length === 0 && <DeleteImport level={imported} />}
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, marginBottom: 2 },
  best: { color: colors.accent, marginTop: 12 },
  play: { marginTop: 18 },
  cards: { marginTop: 18 },
  hint: { fontSize: 13, textAlign: 'center', marginTop: 12 },
});

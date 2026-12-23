import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { SAMPLES } from '../core/sample';
import { BackButton, H2, Muted, Panel, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';

/** Picks a built-in deck to try. Nothing is saved unless the player chooses to. */
export default function TrySample() {
  return (
    <Screen narrow>
      <Panel>
        <BackButton label="← Back" />
        <H2>Try a sample deck</H2>
        <Muted style={styles.intro}>Review one now. It isn’t added to your decks, and your progress isn’t kept, unless you save it.</Muted>
        {SAMPLES.map((d) => (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            accessibilityLabel={`${d.name}, ${d.cards.length} cards`}
            onPress={() => router.push(`/deck/${d.id}`)}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <T weight="semibold" style={styles.name}>
              {d.name}
            </T>
            <Muted style={styles.small} numberOfLines={1}>
              {d.cards.length} cards · {d.blurb}
            </Muted>
          </Pressable>
        ))}
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 4, marginBottom: 14 },
  row: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.subtle,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 60,
    justifyContent: 'center',
    marginBottom: 10,
  },
  rowPressed: { borderColor: colors.accent, backgroundColor: 'rgba(255,177,92,0.10)' },
  name: { fontSize: 17 },
  small: { fontSize: 13 },
});

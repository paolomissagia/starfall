import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LANGUAGES, type Language } from '../core/library';
import { findDeck, useStore } from '../state/store';
import { DeckRow } from '../ui/DeckRow';
import { BackButton, H2, Muted, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';

/** /decks is where a game is chosen: a language unfolds its levels, and a level leads to its decks. */
export default function DeckPicker() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Screen>
      <BackButton />
      <H2>What do you want to learn?</H2>
      <View style={styles.list}>
        {LANGUAGES.map((language) => (
          <LanguageMenu
            key={language.name}
            language={language}
            open={open === language.name}
            onToggle={() => setOpen(open === language.name ? null : language.name)}
          />
        ))}
      </View>
    </Screen>
  );
}

function LanguageMenu({ language, open, onToggle }: { language: Language; open: boolean; onToggle: () => void }) {
  const { name, levels } = language;
  return (
    <View style={styles.list}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => [styles.language, open && styles.open, pressed && styles.pressed]}
      >
        <View style={styles.name}>
          <T weight="semibold" style={styles.title}>
            {name}
          </T>
          <Muted style={styles.small}>{levels.map((l) => l.shortName).join(' · ')}</Muted>
        </View>
        <T style={[styles.arrow, open && styles.arrowOpen]}>▸</T>
      </Pressable>
      {open && <Levels language={language} />}
    </View>
  );
}

function Levels({ language }: { language: Language }) {
  const state = useStore((s) => s);
  return (
    <View style={styles.levels}>
      {language.levels.map(({ id, shortName, audience, main, topics }) => (
        <DeckRow
          key={id}
          deck={findDeck(state, main.id)!}
          title={shortName}
          detail={audience}
          href={topics.length > 0 ? `/level/${id}` : `/deck/${main.id}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  language: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.panel,
  },
  open: { borderColor: colors.accent },
  pressed: { backgroundColor: 'rgba(40, 43, 80, 0.86)' },
  name: { flex: 1 },
  title: { fontSize: 19 },
  small: { fontSize: 13 },
  arrow: { fontSize: 18, color: colors.accent, paddingHorizontal: 6 },
  arrowOpen: { transform: [{ rotate: '90deg' }] },
  // Set in from the language they belong to.
  levels: { gap: 10, marginLeft: 18, marginBottom: 6 },
});

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { parseDeck } from '../core/parser';
import { SAMPLE_CARDS, SAMPLE_NAME } from '../core/sample';
import { pickDeckFile } from '../files/pickDeckFile';
import type { PickedFile } from '../files/shared';
import { useFileDrop } from '../files/useFileDrop';
import { setPending, useStore } from '../state/store';
import type { Deck } from '../state/types';
import { Button, fieldStyle, Muted, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';
import { toast } from '../ui/toast';
import { UpdateCheck } from '../ui/UpdateCheck';

const isWeb = Platform.OS === 'web';

function importText(text: string, fallbackName: string): void {
  const result = parseDeck(text);
  if (result.cards.length === 0) {
    toast(
      result.skipped > 0
        ? 'No cards found: every row was missing a front or a back.'
        : 'No cards found. Each line needs a term and a definition separated by a tab, comma or semicolon.',
    );
    return;
  }
  setPending({ name: result.deckName || fallbackName, cards: result.cards, skipped: result.skipped });
  router.push('/import');
}

function importPicked(file: PickedFile): void {
  const fallback = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported deck';
  importText(file.text, fallback);
}

function showFileError(e: unknown): void {
  toast(e instanceof Error ? e.message : 'Could not read that file.');
}

function trySample(): void {
  setPending({ name: SAMPLE_NAME, cards: SAMPLE_CARDS.map((c) => ({ ...c })), skipped: 0 });
  router.push('/import');
}

export default function Home() {
  const decks = useStore((s) => s.decks);
  const saveFailed = useStore((s) => s.saveFailed);
  const compact = useWindowDimensions().height < 640;
  const [pasteOpen, setPasteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const dragging = useFileDrop(importPicked, showFileError);

  useEffect(() => {
    if (saveFailed) toast('Saving failed, so new decks may be lost when you close the app.');
  }, [saveFailed]);

  const choose = async () => {
    try {
      const file = await pickDeckFile();
      if (file) importPicked(file);
    } catch (e) {
      showFileError(e);
    }
  };

  const empty = decks.length === 0;

  return (
    <Screen narrow>
      {empty ? <Hero compact={compact} /> : <BrandBar />}

      {dragging && (
        <View style={styles.dropBanner}>
          <T weight="semibold" style={{ color: colors.accent }}>
            Drop to import
          </T>
        </View>
      )}

      {empty ? (
        <View style={styles.section}>
          <Button variant="primary" big label="Import a deck" onPress={() => void choose()} />
          <Button big label="Try the sample deck" onPress={trySample} />
          <Muted style={styles.formats}>
            Anki plain-text export (.txt), CSV or TSV{isWeb ? '. You can also drop a file here.' : ''}
          </Muted>
        </View>
      ) : (
        <View style={styles.section}>
          <SectionLabel label="Your decks" />
          {decks.map((d) => (
            <DeckRow key={d.id} deck={d} />
          ))}

          <SectionLabel label="Add a deck" style={{ marginTop: 18 }} />
          <View style={styles.addRow}>
            <AddChip icon="⇪" label={isWeb ? 'File' : 'Import'} onPress={() => void choose()} />
            <AddChip icon="✎" label="Paste" active={pasteOpen} onPress={() => setPasteOpen((o) => !o)} />
            <AddChip icon="✦" label="Sample" onPress={trySample} />
          </View>
        </View>
      )}

      {(pasteOpen || empty) && (
        <View style={styles.section}>
          {empty && (
            <Disclosure label="Paste your cards instead" open={pasteOpen} onToggle={() => setPasteOpen((o) => !o)} />
          )}
          {pasteOpen && (
            <View style={{ gap: 8 }}>
              <TextInput
                multiline
                value={pasted}
                onChangeText={setPasted}
                placeholder={'One card per line: term, then a tab (or comma), then the definition\nhola, hello\ngracias, thank you'}
                placeholderTextColor={colors.muted}
                style={[fieldStyle, styles.textarea]}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button
                label="Import pasted cards"
                onPress={() => (pasted.trim() ? importText(pasted, 'Pasted deck') : toast('Paste some cards first.'))}
              />
            </View>
          )}
        </View>
      )}

      <View style={styles.section}>
        <Disclosure label="How do I export from Anki?" open={helpOpen} onToggle={() => setHelpOpen((o) => !o)} />
        {helpOpen &&
          [
            'In Anki on your computer, open Browse and select the deck (or cards) you want.',
            'Choose File → Export (or Notes → Export Notes).',
            'Pick “Notes in Plain Text (.txt)”. Turning off “Include HTML and media references” gives the cleanest result.',
            'Import the exported file here. The first field becomes the front, the second the back.',
          ].map((step, i) => (
            <Muted key={i} style={styles.step}>
              {i + 1}. {step}
            </Muted>
          ))}
      </View>

      <View style={styles.footer}>
        <UpdateCheck />
        <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')} style={styles.privacy}>
          <Muted style={styles.small}>Privacy policy</Muted>
        </Pressable>
      </View>
    </Screen>
  );
}

/** Title with a small falling rock, echoing what the player sees in game. */
function Hero({ compact }: { compact: boolean }) {
  return (
    <View style={[styles.hero, compact && styles.heroCompact]}>
      <View style={styles.meteor} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.trail, { width: 3, height: 34, opacity: 0.35, left: 10, top: -30 }]} />
        <View style={[styles.trail, { width: 4, height: 46, opacity: 0.6, left: 17, top: -40 }]} />
        <View style={[styles.trail, { width: 3, height: 30, opacity: 0.35, left: 25, top: -26 }]} />
        <View style={styles.rock}>
          <T weight="semibold" style={styles.rockText}>
            hola
          </T>
        </View>
      </View>
      <T weight="bold" style={[styles.title, compact && styles.titleCompact]}>
        Starfall
      </T>
      <Muted style={styles.tagline}>Flashcards fall from the sky. Type the answer before they land.</Muted>
    </View>
  );
}

/** Slim header for returning players, so their decks are above the fold on small screens. */
function BrandBar() {
  return (
    <View style={styles.brandBar}>
      <View style={styles.markRock} />
      <T weight="bold" style={styles.brandTitle}>
        Starfall
      </T>
    </View>
  );
}

function SectionLabel({ label, style }: { label: string; style?: object }) {
  return (
    <Muted weight="semibold" style={[styles.sectionLabel, style]}>
      {label.toUpperCase()}
    </Muted>
  );
}

function DeckRow({ deck }: { deck: Deck }) {
  return (
    <View style={styles.deck}>
      <Pressable
        style={({ pressed }) => [styles.deckMain, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${deck.name} settings`}
        onPress={() => router.push(`/deck/${deck.id}`)}
      >
        <T weight="semibold" numberOfLines={1} style={styles.deckName}>
          {deck.name}
        </T>
        <Muted style={styles.small} numberOfLines={1}>
          {deck.cards.length} cards{deck.best ? ` · best ${deck.best.toLocaleString()}` : ''}
        </Muted>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${deck.name}`}
        onPress={() => router.push(`/play/${deck.id}`)}
        style={({ pressed }) => [styles.play, pressed && styles.playPressed]}
        hitSlop={4}
      >
        <T weight="bold" style={styles.playIcon}>
          ▶
        </T>
      </Pressable>
    </View>
  );
}

function AddChip({
  icon,
  label,
  active = false,
  onPress,
}: {
  icon: string;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: label === 'Paste' ? active : undefined }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, (pressed || active) && styles.chipActive]}
    >
      <T style={styles.chipIcon}>{icon}</T>
      <T weight="medium" style={styles.chipLabel}>
        {label}
      </T>
    </Pressable>
  );
}

function Disclosure({ label, open, onToggle }: { label: string; open: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      style={styles.disclosure}
    >
      <Muted weight="medium">
        {open ? '▾' : '▸'} {label}
      </Muted>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 40, marginBottom: 28 },
  heroCompact: { paddingTop: 28, marginBottom: 20 },
  meteor: { marginBottom: 14, transform: [{ rotate: '-14deg' }] },
  trail: { position: 'absolute', borderRadius: 2, backgroundColor: colors.accent },
  rock: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#4a3a33',
    borderWidth: 1.5,
    borderColor: colors.accent,
    shadowColor: colors.accentStrong,
    shadowOpacity: 0.9,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  rockText: { fontSize: 15, color: '#fff8ef' },
  title: { fontSize: 46, letterSpacing: -1.5, lineHeight: 52 },
  titleCompact: { fontSize: 38, lineHeight: 44 },
  tagline: { fontSize: 15, textAlign: 'center', maxWidth: 320, marginTop: 4, lineHeight: 21 },
  brandBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  markRock: {
    width: 22,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#4a3a33',
    borderWidth: 1.5,
    borderColor: colors.accent,
    transform: [{ rotate: '-14deg' }],
    shadowColor: colors.accentStrong,
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  brandTitle: { fontSize: 26, letterSpacing: -0.8 },
  section: { gap: 10, marginBottom: 14 },
  sectionLabel: { fontSize: 12, letterSpacing: 1.4, marginBottom: 2 },
  formats: { fontSize: 13, textAlign: 'center', marginTop: 2 },
  dropBanner: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.accent,
    backgroundColor: 'rgba(255,177,92,0.08)',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 14,
  },
  deck: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    paddingRight: 8,
  },
  deckMain: { flex: 1, paddingHorizontal: 16, paddingVertical: 12, minHeight: 60, justifyContent: 'center', borderRadius: 14 },
  deckName: { fontSize: 17 },
  pressed: { backgroundColor: 'rgba(255,255,255,0.04)' },
  small: { fontSize: 13 },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPressed: { backgroundColor: '#ffbf75', transform: [{ scale: 0.95 }] },
  playIcon: { fontSize: 15, color: colors.accentText, marginLeft: 2 },
  addRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    backgroundColor: colors.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  chipActive: { borderColor: colors.accent, backgroundColor: 'rgba(255,177,92,0.10)' },
  chipIcon: { fontSize: 18, color: colors.accent },
  chipLabel: { fontSize: 14 },
  disclosure: { paddingVertical: 8, alignSelf: 'flex-start' },
  textarea: {
    minHeight: 120,
    padding: 12,
    fontFamily: Platform.select({ web: 'ui-monospace, monospace', default: 'monospace' }),
    fontSize: 14,
    textAlignVertical: 'top',
  },
  step: { fontSize: 14 },
  footer: { alignItems: 'center', marginTop: 16, gap: 4 },
  privacy: { padding: 8 },
});

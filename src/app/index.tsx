import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { levelLabel } from '../core/library';
import { parseDeck } from '../core/parser';
import { describeNext } from '../core/review';
import { pickDeckFile } from '../files/pickDeckFile';
import type { PickedFile } from '../files/shared';
import { useFileDrop } from '../files/useFileDrop';
import { setPending, useStore } from '../state/store';
import type { Deck } from '../state/types';
import { DeckMenu } from '../ui/DeckMenu';
import { Button, IconButton, Muted, T } from '../ui/kit';
import { HeroMeteors } from '../ui/HeroMeteors';
import { ReorderList } from '../ui/ReorderList';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';
import { useReviewSummary } from '../ui/useReviewSummary';
import { toast } from '../ui/toast';
import { UpdateCheck } from '../ui/UpdateCheck';
import { useCompact } from '../ui/useCompact';

const isWeb = Platform.OS === 'web';

function importPicked(file: PickedFile): void {
  const result = parseDeck(file.text);
  if (result.cards.length === 0) {
    toast(
      result.skipped > 0
        ? 'No cards found: every row was missing a front or a back.'
        : 'No cards found. Each line needs a term and a definition separated by a tab, comma or semicolon.',
    );
    return;
  }
  const fallback = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported deck';
  setPending({ name: result.deckName || fallback, cards: result.cards, skipped: result.skipped });
  router.push('/import');
}

function showFileError(e: unknown): void {
  toast(e instanceof Error ? e.message : 'Could not read that file.');
}

function browse(): void {
  router.push('/library');
}

export default function Home() {
  const decks = useStore((s) => s.decks);
  const saveFailed = useStore((s) => s.saveFailed);
  const loadFailed = useStore((s) => s.loadFailed);
  const compact = useCompact();
  const [reordering, setReordering] = useState(false);
  const dragging = useFileDrop(importPicked, showFileError);

  useEffect(() => {
    if (saveFailed) toast('Saving failed, so new decks and review progress may be lost when you close the app.');
  }, [saveFailed]);

  useEffect(() => {
    if (loadFailed) toast("Some saved decks couldn't be read. Nothing was deleted.");
  }, [loadFailed]);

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
          <Button variant="primary" big label="Browse decks" onPress={browse} />
          <Button big label="Import a deck" onPress={() => void choose()} />
          <Muted style={styles.formats}>
            Anki plain-text export (.txt), CSV or TSV{isWeb ? '. You can also drop a file here.' : ''}
          </Muted>
        </View>
      ) : (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <SectionLabel label="Your decks" />
            {decks.length > 1 && (
              <IconButton
                icon={reordering ? 'done' : 'reorder'}
                label={reordering ? 'Done reordering' : 'Reorder decks'}
                color={reordering ? colors.accent : colors.muted}
                onPress={() => setReordering(!reordering)}
                style={styles.reorder}
              />
            )}
          </View>
          {reordering && decks.length > 1 ? (
            <ReorderList decks={decks} />
          ) : (
            decks.map((d) => <DeckRow key={d.id} deck={d} />)
          )}

          <SectionLabel label="Add a deck" style={{ marginTop: 18 }} />
          <View style={styles.addRow}>
            <AddChip icon="✦" label="Browse decks" onPress={browse} />
            <AddChip icon="⇪" label="Import a file" onPress={() => void choose()} />
          </View>
        </View>
      )}

      <View style={styles.footer}>
        <UpdateCheck />
        <View style={styles.links}>
          <Pressable accessibilityRole="link" onPress={() => router.push('/help')} style={styles.link}>
            <Muted style={styles.small}>How reviews work</Muted>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')} style={styles.link}>
            <Muted style={styles.small}>Privacy policy</Muted>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

/** Title over three falling words in different languages, echoing what the player sees in game. */
function Hero({ compact }: { compact: boolean }) {
  return (
    <View style={[styles.hero, compact && styles.heroCompact]}>
      <HeroMeteors />
      <T weight="bold" style={[styles.title, compact && styles.titleCompact]}>
        Starfall
      </T>
      <Muted style={styles.tagline}>
        Words fall from the sky in the language you’re learning. Type the meaning before they land.
      </Muted>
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
      <View style={{ flex: 1 }} />
      <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} style={styles.settings} />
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
  const summary = useReviewSummary(deck);
  const { count } = summary;
  const level = levelLabel(deck.source);
  const [menu, setMenu] = useState(false);
  return (
    <View style={styles.deck}>
      <Pressable
        style={({ pressed }) => [styles.deckMain, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${deck.name} settings`}
        accessibilityHint="Long press for more options"
        onPress={() => router.push(`/deck/${deck.id}`)}
        onLongPress={() => setMenu(true)}
      >
        <T weight="semibold" numberOfLines={1} style={styles.deckName}>
          {deck.name}
        </T>
        <Muted style={styles.small} numberOfLines={2}>
          {level && `${level} · `}
          {deck.cards.length} cards
          {count > 0 ? (
            <Muted style={styles.toReview}> · {count} to review</Muted>
          ) : (
            ` · ${describeNext(summary, summary.now)}`
          )}
        </Muted>
      </Pressable>
      {count > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Review ${deck.name}`}
          onPress={() => router.push(`/play/${deck.id}`)}
          style={({ pressed }) => [styles.play, pressed && styles.playPressed]}
          hitSlop={4}
        >
          <T weight="bold" style={styles.playIcon}>
            ▶
          </T>
        </Pressable>
      )}
      {menu && <DeckMenu deck={deck} onClose={() => setMenu(false)} />}
    </View>
  );
}

function AddChip({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
    >
      <T style={styles.chipIcon}>{icon}</T>
      <T weight="medium" style={styles.chipLabel}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 16, marginBottom: 28 },
  heroCompact: { paddingTop: 4, marginBottom: 20 },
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
  // Centred above the play buttons and drag handles, like `reorder`.
  settings: { marginRight: 13 },
  brandTitle: { fontSize: 26, letterSpacing: -0.8 },
  section: { gap: 10, marginBottom: 14 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Keeps the button from making the heading taller.
  reorder: { marginRight: 13, marginVertical: -10 },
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
  toReview: { fontSize: 13, color: colors.accent },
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
  chipPressed: { borderColor: colors.accent, backgroundColor: 'rgba(255,177,92,0.10)' },
  chipIcon: { fontSize: 18, color: colors.accent },
  chipLabel: { fontSize: 14 },
  footer: { alignItems: 'center', marginTop: 16, gap: 4 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  link: { padding: 8 },
});
